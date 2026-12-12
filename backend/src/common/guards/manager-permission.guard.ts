import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import status from 'http-status';
import { ManagerPermission, UserRole } from '../../generated/prisma/enums';
import AppError from '../../config/errorHelpers/AppError';
import prisma from '../../shared/prisma';
import { IRequestUser } from '../../app/interfaces/requestUser.interface';
import { MANAGER_PERMISSION_KEY } from '../decorators/manager-permission.decorator';

type ManagerRequest = Request & {
  user?: IRequestUser;
  body?: Record<string, unknown>;
};

@Injectable()
export class ManagerPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<ManagerPermission>(
      MANAGER_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!permission) return true;

    const request = context.switchToHttp().getRequest<ManagerRequest>();
    const user = request.user;
    if (!user || user.role !== UserRole.MANAGER) return true;

    const turfIds = await this.resolveTurfIds(request);
    const where = {
      managerId: user.userId,
      permissions: { some: { permission } },
      ...(turfIds.length ? { turfId: { in: turfIds } } : {}),
    };
    const assignments = await prisma.turfManager.findMany({
      where,
      select: { turfId: true },
    });

    const hasAccess = turfIds.length
      ? new Set(assignments.map((assignment) => assignment.turfId)).size === turfIds.length
      : assignments.length > 0;
    if (!hasAccess) {
      throw new AppError(status.FORBIDDEN, 'You do not have permission to manage this resource');
    }
    return true;
  }

  private async resolveTurfIds(request: ManagerRequest): Promise<string[]> {
    const getParam = (key: string) => {
      const value = request.params?.[key];
      return typeof value === 'string' ? value : undefined;
    };
    const queryTurfId = request.query?.turfId;
    const directTurfId = getParam('turfId') ||
      (typeof queryTurfId === 'string' ? queryTurfId : undefined) ||
      (typeof request.body?.turfId === 'string' ? request.body.turfId : undefined);
    if (directTurfId) return [directTurfId];

    const requestSlotIds: unknown = request.body?.slotIds;
    const slotIds = Array.isArray(requestSlotIds)
      ? requestSlotIds.filter((value: unknown): value is string => typeof value === 'string')
      : [];
    if (slotIds.length) {
      const slots = await prisma.turfSlot.findMany({
        where: { id: { in: slotIds } },
        select: { turfId: true },
      });
      if (slots.length !== new Set(slotIds).size) {
        throw new AppError(status.NOT_FOUND, 'One or more slots were not found');
      }
      return [...new Set(slots.map((slot) => slot.turfId))];
    }

    const requestBookingIds: unknown = request.body?.bookingIds;
    const bookingIds = [
      getParam('bookingId'),
      ...(Array.isArray(requestBookingIds)
        ? requestBookingIds.filter((value: unknown): value is string => typeof value === 'string')
        : []),
    ].filter((value): value is string => Boolean(value));
    if (bookingIds.length) {
      const bookings = await prisma.booking.findMany({
        where: { id: { in: bookingIds } },
        select: {
          bookingSlots: { select: { slot: { select: { turfId: true } } } },
        },
      });
      if (bookings.length !== new Set(bookingIds).size) {
        throw new AppError(status.NOT_FOUND, 'One or more bookings were not found');
      }
      const turfIds = [...new Set(bookings.flatMap((booking) =>
        booking.bookingSlots.map((bookingSlot) => bookingSlot.slot.turfId),
      ))];
      if (!turfIds.length) throw new AppError(status.FORBIDDEN, 'Resource is not attached to an assigned turf');
      return turfIds;
    }

    let invoiceId = getParam('invoiceId');
    const paymentId = getParam('paymentId');
    if (!invoiceId && paymentId) {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        select: { invoiceId: true },
      });
      if (!payment) throw new AppError(status.NOT_FOUND, 'Payment not found');
      invoiceId = payment.invoiceId;
    }
    if (invoiceId) {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        select: { bookingId: true },
      });
      if (!invoice) throw new AppError(status.NOT_FOUND, 'Invoice not found');
      if (!invoice.bookingId) throw new AppError(status.FORBIDDEN, 'Invoice is not attached to a manager turf');
      const booking = await prisma.booking.findUnique({
        where: { id: invoice.bookingId },
        select: { bookingSlots: { select: { slot: { select: { turfId: true } } } } },
      });
      const turfIds = [...new Set(booking?.bookingSlots.map(({ slot }) => slot.turfId) ?? [])];
      if (!turfIds.length) throw new AppError(status.FORBIDDEN, 'Resource is not attached to an assigned turf');
      return turfIds;
    }

    const slotId = getParam('slotId');
    if (slotId) {
      const slot = await prisma.turfSlot.findUnique({
        where: { id: slotId },
        select: { turfId: true },
      });
      if (!slot) throw new AppError(status.NOT_FOUND, 'Slot not found');
      return [slot.turfId];
    }

    const reviewId = getParam('reviewId');
    if (reviewId) {
      const review = await prisma.review.findUnique({
        where: { id: reviewId },
        select: { turfId: true },
      });
      if (!review) throw new AppError(status.NOT_FOUND, 'Review not found');
      return [review.turfId];
    }

    return [];
  }
}
