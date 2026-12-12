import { Controller, Get, Param, Patch, Post, Query, Res, UseGuards, Body } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireManagerPermission } from '../../../common/decorators/manager-permission.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import { ManagerPermission, PaymentStatus, UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { BookingPaymentService } from './booking-payment.service';
import { InvoiceService } from '../invoice/invoice.service';

import config from '../../../config/index';

@Controller(config.apiPrefix)
export class PaymentController {
  constructor(
    private readonly bookingPaymentService: BookingPaymentService,
    private readonly invoiceService: InvoiceService
  ) { }

  @Post('bookings/:bookingId/manual-payment')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async manualPayment(
    @CurrentUser() user: IRequestUser,
    @Param('bookingId') bookingId: string,
    @Body() body: { amount: number; method: 'CASH'; reference?: string; note?: string },
    @Res() res: Response,
  ) {
    const data = await this.bookingPaymentService.manualPayment(user, bookingId, body);
    sendResponse(res, {
      statusCode: status.CREATED,
      success: true,
      message: 'Manual payment recorded successfully',
      data,
    });
  }

  @Get('invoices/:invoiceId/payments')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async listPaymentsByInvoice(
    @CurrentUser() user: IRequestUser,
    @Param('invoiceId') invoiceId: string,
    @Res() res: Response,
  ) {
    const data = await this.bookingPaymentService.listPaymentsByInvoice(user, invoiceId);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Payments fetched successfully',
      data,
    });
  }

  @Get('payments/:paymentId/receipt')
  @AuthRoles(UserRole.USER, UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async downloadPaymentReceipt(
    @CurrentUser() user: IRequestUser,
    @Param('paymentId') paymentId: string,
    @Query('format') format: 'A4' | 'A5' | '80mm' | '58mm' | '76mm' = 'A4',
    @Res() res: Response,
  ) {
    const pdf = await this.invoiceService.generatePaymentReceiptPdf(user, paymentId, format);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="payment-receipt-${paymentId}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }

  @Patch('payments/:paymentId/status')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER, UserRole.SUPER_ADMIN)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async updatePaymentStatus(
    @CurrentUser() user: IRequestUser,
    @Param('paymentId') paymentId: string,
    @Body() body: { status: PaymentStatus; note?: string },
    @Res() res: Response,
  ) {
    const data = await this.bookingPaymentService.updatePaymentStatus(user, paymentId, body);
    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Payment status updated successfully',
      data,
    });
  }

}
