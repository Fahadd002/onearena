import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { RequireManagerPermission } from '../../../common/decorators/manager-permission.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import { UserRole, ManagerPermission } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';

import config from '../../../config/index';
import { generateBookingInvoicePdfFromHtml, renderUserLedgerHtml } from '../../utils/bookingInvoicePdf';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { UserLedgerService } from './user-ledger.service';

@Controller(config.apiPrefix)
export class UserLedgerController {
  constructor(private readonly service: UserLedgerService) {}

  @Get('admin/user-ledger/users')
  @AuthRoles(UserRole.ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async getUserDropdown(
    @CurrentUser() user: IRequestUser,
    @Res() res: Response,
    @Query('search') search?: string,
  ) {
    const data = await this.service.getUserDropdownForLedger(user, search);

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'User dropdown for ledger fetched successfully',
      data,
    });
  }

  @Get('admin/user-ledger/report')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async getUserLedgerReport(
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

    const data = await this.service.getUserLedger(user, userId, {
      startDate,
      endDate,
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'User ledger report fetched successfully',
      data,
    });
  }

  @Get('admin/user-ledger/report/pdf')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.BOOKING_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async downloadUserLedgerReport(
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

    const report = await this.service.getUserLedger(user, userId, {
      startDate,
      endDate,
      includeAllTransactions: true,
    });
    const formatAmount = (amount: string | number) => Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const closingBalance = Number(report.summary.closingBalance);
    const html = await renderUserLedgerHtml({
      user: report.user,
      period: startDate || endDate   ? `${startDate || 'All dates'} to ${endDate || 'Present'}` : 'All dates',
      openingBalance: formatAmount(Math.abs(Number(report.summary.openingBalance))),
      openingSide: Number(report.summary.openingBalance) > 0  ? 'Cr'
        : Number(report.summary.openingBalance) < 0  ? 'Dr'
        : '—',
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
      'Content-Disposition': `inline; filename="user-ledger-${safeUserId}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }

}