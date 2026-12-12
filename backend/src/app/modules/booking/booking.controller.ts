import { Controller, Get, Param, Query, Res, UseGuards, Post, Body, Delete, Patch } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireManagerPermission } from '../../../common/decorators/manager-permission.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import { ManagerPermission, UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { BookingPayload, BookingService } from './booking.service';

import config from '../../../config/index';

@Controller(config.apiPrefix)
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  //Get Booking For indivisual Turf

  @Get('bookings')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async list(
    @Res() res: Response,
    @CurrentUser() user: IRequestUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('bookingStatus') bookingStatus?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('turfId') turfId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.bookingService.list(
      user,
      Number(page) || 1,
      Number(limit) || 10,
      { bookingStatus, paymentStatus, turfId, startDate, endDate, sortBy, sortOrder, search },
    );
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Bookings fetched successfully',
      data,
    });
  }

  @Get('bookings/:bookingId')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async findById(
    @Res() res: Response,
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
  ) {
    const data = await this.bookingService.findById(user, bookingId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking fetched successfully',
      data,
    });
  }

  @Post('bookings')
  @AuthRoles(UserRole.USER)
  @UseGuards(CheckAuthGuard)
  async createBooking(
    @CurrentUser() user: IRequestUser,
    @Body() body: BookingPayload,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.createBooking(user, body);
    sendResponse(res, {
      statusCode: status.CREATED,
      success: true,
      message: 'Booking created successfully',
      data,
    });
  }

  @Delete('bookings/:bookingId')
  @AuthRoles(UserRole.USER)
  @UseGuards(CheckAuthGuard)
  async cancel(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.cancel(user, bookingId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking cancelled successfully',
      data,
    });
  }

  @Patch('bookings/bulk-payment-status')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async bulkPaymentStatus(
    @CurrentUser() user: IRequestUser,
    @Body() body: { bookingIds: string[]; bookingStatus: string },
    @Res() res: Response,
  ) {
    const data = await this.bookingService.bulkUpdatePaymentStatus(
      user,
      body.bookingIds,
      body.bookingStatus as any,
    );
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Bulk booking status updated',
      data,
    });
  }

  @Patch('admin/bookings/:bookingId/slot-status')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async updateBookingStatus(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Body() body: { bookingStatus: string },
    @Res() res: Response,
  ) {
    const data = await this.bookingService.updateBookingStatus(user, bookingId, body);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking status updated',
      data,
    });
  }

  @Patch('admin/bookings/:bookingId/payment')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async updatePayment(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Body() body: { paymentStatus?: string; totalAmount?: number },
    @Res() res: Response,
  ) {
    const data = await this.bookingService.updatePayment(user, bookingId, body);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Payment updated',
      data,
    });
  }

  @Post('bookings/:bookingId/confirm')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async confirm(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.confirm(user, bookingId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking confirmed successfully',
      data,
    });
  }

  @Post('bookings/:bookingId/reject')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async reject(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.reject(user, bookingId);
    sendResponse(res!, {
      statusCode: status.OK,
      success: true,
      message: 'Booking rejected successfully',
      data,
    });
  }

@Post('bookings/:bookingId/complete')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async complete(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.complete(user, bookingId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking completed successfully',
      data,
    });
  }

  @Patch('bookings/:bookingId/verify-advance')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async verifyAdvancePayment(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingService.verifyAdvancePayment(user, bookingId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Advance payment verified successfully',
      data,
});
  }

  @Post('admin/bookings')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async bookingByAdmin(
    @CurrentUser() user: IRequestUser,
    @Body() body: { userId: string; slotIds: string[]; discountAmount?: number; bookingName?: string; bookingPhone?: string; advancePayment?: { method: string; amount: number; senderMobile?: string; transactionId?: string; reference?: string; note?: string } },
    @Res() res: Response,
  ) {
    const data = await this.bookingService.bookingByAdmin(user, body);
    sendResponse(res, {
      statusCode: status.CREATED,
      success: true,
      message: 'Booking created successfully',
      data,
    });
  }

  @Post('admin/bookings/:bookingId/confirm-with-payment')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async confirmWithPayment(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Body() body: { paymentAmount: number; paymentMethod: 'CASH'; reference?: string; note?: string },
    @Res() res: Response,
  ) {
    const data = await this.bookingService.confirmWithPayment(user, bookingId, body);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Booking confirmed successfully',
      data,
    });
  }
}
