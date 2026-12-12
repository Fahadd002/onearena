import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';

import config from '../../../config/index';
import { generateBookingInvoicePdfFromHtml, renderAdminLedgerHtml } from '../../utils/bookingInvoicePdf';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SuperAdminLedgerService } from './super-admin-ledger.service';

@Controller(config.apiPrefix)
export class SuperAdminLedgerController {
  constructor(private readonly service: SuperAdminLedgerService) {}

  @Get('super-admin/ledger/admins')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async getAdminDropdown(
    @CurrentUser() user: IRequestUser,
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const data = await this.service.getAdminDropdownForLedger(user, search);

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Admin dropdown for ledger fetched successfully',
      data,
    });
  }

  @Get('super-admin/ledger/report')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async getAdminLedgerReport(
    @CurrentUser() user: IRequestUser,
    @Res() res: Response,
    @Query('userId') userId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    if (!userId) {
      sendResponse(res, {
        statusCode: status.BAD_REQUEST,
        success: false,
        message: 'userId is required',
        data: null,
      });
      return;
    }

    const data = await this.service.getAdminLedger(user, userId, {
      startDate,
      endDate,
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Admin ledger report fetched successfully',
      data,
    });
  }

  @Get('super-admin/ledger/report/pdf')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async downloadAdminLedgerReport(
    @CurrentUser() user: IRequestUser,
    @Res() res: Response,
    @Query('userId') userId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    if (!userId) {
      sendResponse(res, {
        statusCode: status.BAD_REQUEST,
        success: false,
        message: 'userId is required',
        data: null,
      });
      return;
    }

    const report = await this.service.getAdminLedger(user, userId, {
      startDate,
      endDate,
      includeAllTransactions: true,
    });
    const formatAmount = (amount: string | number) =>
      Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const closingBalance = Number(report.summary.closingBalance);
    const html = await renderAdminLedgerHtml({
      user: report.user,
      period: startDate || endDate ? `${startDate || 'All dates'} to ${endDate || 'Present'}` : 'All dates',
      openingBalance: formatAmount(Math.abs(Number(report.summary.openingBalance))),
      openingSide:
        Number(report.summary.openingBalance) > 0 ? 'Cr' : Number(report.summary.openingBalance) < 0 ? 'Dr' : '—',
      totalDr: formatAmount(report.summary.totalDr.toString()),
      totalCr: formatAmount(report.summary.totalCr.toString()),
      closingBalance: formatAmount(Math.abs(closingBalance)),
      closingSide: closingBalance > 0 ? 'Cr' : closingBalance < 0 ? 'Dr' : '—',
      transactions: report.transactions.map((transaction) => ({
        ...transaction,
        date: new Intl.DateTimeFormat('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZone: transaction.timezone,
        }).format(transaction.date),
        hasDr: !transaction.dr.isZero(),
        hasCr: !transaction.cr.isZero(),
        dr: formatAmount(transaction.dr.toString()),
        cr: formatAmount(transaction.cr.toString()),
        balance: formatAmount(Math.abs(Number(transaction.balance))),
      })),
    });
    const pdf = await generateBookingInvoicePdfFromHtml(html);
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="admin-ledger-${safeUserId}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }
}