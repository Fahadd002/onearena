import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireManagerPermission } from '../../../common/decorators/manager-permission.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermission, UserRole } from '../../../generated/prisma/enums';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { InvoiceService } from './invoice.service';

import config from '../../../config/index';

@Controller(config.apiPrefix)
export class InvoiceController {
  constructor(private readonly service: InvoiceService) {}

  @Get('subscription-invoices/:id/download')
  @AuthRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async downloadSubscriptionInvoice(
    @CurrentUser() user: IRequestUser,
    @Param('id') invoiceId: string,
    @Res() res: Response,
  ) {
    const { pdf, invoiceNumber } = await this.service.downloadSubscriptionInvoicePdf(user, invoiceId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="subscription-invoice-${invoiceNumber}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }

  @Get('bookings/:bookingId/invoice')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async byBooking(@CurrentUser() user: IRequestUser, @Param('bookingId') bookingId: string, @Res() res: Response) {
    const data = await this.service.byBooking(user, bookingId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Invoice fetched successfully', data });
  }

  @Get('bookingInvoice/:id/download')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async downloadBookingInvoice(
    @CurrentUser() user: IRequestUser,
    @Param('id') invoiceId: string,
    @Res() res: Response,
  ) {
    const { pdf, invoiceNumber } = await this.service.downloadInvoicePdf(user, invoiceId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="booking-invoice-${invoiceNumber}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }

  @Get('invoices')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async list(
    @CurrentUser() user: IRequestUser,
    @Res() res: Response,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') invoiceStatus?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
  ) {
    const data = await this.service.list(
      user,
      Number(page) || 1,
      Number(limit) || 10,
      { status: invoiceStatus, paymentStatus, startDate, endDate, search, sortBy, sortOrder },
    );
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Invoices fetched successfully', data });
  }
}
