import { Body, Controller, Get, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import config from '../../../config/index';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import IDropdownOption from '../../../types/dropdown';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { generateBookingInvoicePdfFromHtml, renderChartOfAccountsHtml } from '../../utils/bookingInvoicePdf';
import { SetupAccountCreateService } from './setup-account.create.service';
import { SetupAccountGetService } from './setup-account.get.service';
import { SetupAccountReportService } from './setup-account.report.service';
import { SetupAccountUpdateService } from './setup-account.update.service';
import {
  createAccountSchema,
  createControlSchema,
  createSubGroupSchema,
  createSubsidiarySchema,
  updateAccountSchema,
  updateControlSchema,
  updateSubGroupSchema,
  updateSubsidiarySchema,
} from './setup-account.validation';

@Controller(`${config.apiPrefix}/setup-account`)
@AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
@UseGuards(CheckAuthGuard)
export class SetupAccountController {
  constructor(
    private readonly getService: SetupAccountGetService,
    private readonly reportService: SetupAccountReportService,
    private readonly createService: SetupAccountCreateService,
    private readonly updateService: SetupAccountUpdateService,
  ) {}

  @Get('groups')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listGroups(@CurrentUser() user: IRequestUser, @Query('turfId') turfId: string | undefined, @Res() res: Response) {
    const data = await this.getService.listGroups(user, turfId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account groups fetched successfully', data });
  }

  @Get('groups/dropdown')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listGroupDropdown(@CurrentUser() user: IRequestUser, @Query('turfId') turfId: string | undefined, @Res() res: Response) {
    const rows = await this.getService.listGroupDropdown(user, turfId);
    const data: IDropdownOption[] = rows.map((row) => ({ label: row.name, value: String(row.accountsGroupId) }));
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account group dropdown fetched successfully', data });
  }

  @Get('categorization/dropdown')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listCategorizationDropdown(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.getService.listCategorizationDropdown(user, turfId, accountsGroupId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Categorization dropdown fetched successfully', data });
  }

  @Get('sub-groups')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listSubGroups(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.getService.listSubGroups(user, turfId, accountsGroupId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account sub-groups fetched successfully', data });
  }

  @Get('sub-groups/dropdown')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listSubGroupDropdown(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.getService.listSubGroupDropdown(user, turfId, accountsGroupId);
    const data: IDropdownOption[] = rows.map((row) => ({ label: row.name, value: String(row.accountsSubGroupId) }));
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account sub-group dropdown fetched successfully', data });
  }

  @Get('sub-groups/next-code')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getNextSubGroupCode(@CurrentUser() user: IRequestUser, @Query('turfId') turfId: string | undefined, @Res() res: Response) {
    const data = await this.getService.getNextSubGroupCode(user, turfId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Next sub-group code fetched successfully', data });
  }

  @Post('sub-groups')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createSubGroup(@CurrentUser() user: IRequestUser, @Body() body: unknown, @Res() res: Response) {
    const payload = createSubGroupSchema.parse(body);
    const data = await this.createService.createSubGroup(user, payload);
    return sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Account sub-group created successfully', data });
  }

  @Patch('sub-groups/:id')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateSubGroup(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: unknown, @Res() res: Response) {
    const payload = updateSubGroupSchema.parse(body);
    const data = await this.updateService.updateSubGroup(user, id, payload);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account sub-group updated successfully', data });
  }

  @Get('controls')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listControls(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsSubGroupId') accountsSubGroupId: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.getService.listControls(user, turfId, accountsSubGroupId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account controls fetched successfully', data });
  }

  @Get('controls/dropdown')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listControlDropdown(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsSubGroupId') accountsSubGroupId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.getService.listControlDropdown(user, turfId, accountsSubGroupId);
    const data: IDropdownOption[] = rows.map((row) => ({ label: row.name, value: String(row.accountsControlId) }));
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account control dropdown fetched successfully', data });
  }

  @Get('controls/next-code')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getNextControlCode(@CurrentUser() user: IRequestUser, @Query('turfId') turfId: string | undefined, @Res() res: Response) {
    const data = await this.getService.getNextControlCode(user, turfId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Next control code fetched successfully', data });
  }

  @Post('controls')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createControl(@CurrentUser() user: IRequestUser, @Body() body: unknown, @Res() res: Response) {
    const payload = createControlSchema.parse(body);
    const data = await this.createService.createControl(user, payload);
    return sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Account control created successfully', data });
  }

  @Patch('controls/:id')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateControl(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: unknown, @Res() res: Response) {
    const payload = updateControlSchema.parse(body);
    const data = await this.updateService.updateControl(user, id, payload);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account control updated successfully', data });
  }

  @Get('subsidiaries')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listSubsidiaries(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsControlId') accountsControlId: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.getService.listSubsidiaries(user, turfId, accountsControlId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account subsidiaries fetched successfully', data });
  }

  @Get('subsidiaries/dropdown')
  async listSubsidiaryDropdown(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsControlId') accountsControlId: string | undefined,
    @Res() res: Response,
  ) {
    const rows = await this.getService.listSubsidiaryDropdown(user, turfId, accountsControlId);
    const data: IDropdownOption[] = rows.map((row) => ({ label: row.name, value: String(row.accountsSubsidiaryId) }));
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account subsidiary dropdown fetched successfully', data });
  }

  @Get('subsidiaries/next-code')
  async getNextSubsidiaryCode(@CurrentUser() user: IRequestUser, @Query('turfId') turfId: string | undefined, @Res() res: Response) {
    const data = await this.getService.getNextSubsidiaryCode(user, turfId);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Next subsidiary code fetched successfully', data });
  }

  @Post('subsidiaries')
  async createSubsidiary(@CurrentUser() user: IRequestUser, @Body() body: unknown, @Res() res: Response) {
    const payload = createSubsidiarySchema.parse(body);
    const data = await this.createService.createSubsidiary(user, payload);
    return sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Account subsidiary created successfully', data });
  }

  @Patch('subsidiaries/:id')
  async updateSubsidiary(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: unknown, @Res() res: Response) {
    const payload = updateSubsidiarySchema.parse(body);
    const data = await this.updateService.updateSubsidiary(user, id, payload);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account subsidiary updated successfully', data });
  }

  @Get('chart-of-accounts/report/pdf')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async getChartOfAccountsReportPdf(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: number | undefined,
    @Query('accountsSubGroupId') accountsSubGroupId: number | undefined,
    @Query('accountsControlId') accountsControlId: number | undefined,
    @Query('accountsSubsidiaryId') accountsSubsidiaryId: number | undefined,
    @Res() res: Response,
  ) {
    const report = await this.reportService.getChartOfAccountsReport(user, turfId, {
      accountsGroupId,
      accountsSubGroupId,
      accountsControlId,
      accountsSubsidiaryId,
    });
    const html = await renderChartOfAccountsHtml(report as unknown as Record<string, unknown>);
    const pdf = await generateBookingInvoicePdfFromHtml(html);
    const safeName = (report.company?.name || 'chart-of-accounts').replace(/[^a-zA-Z0-9_-]/g, '-');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="chart-of-accounts-${safeName}.pdf"`,
      'Content-Length': pdf.length.toString(),
    });
    res.send(pdf);
  }

  @Get('chart-of-accounts/report')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async getChartOfAccountsReport(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: number | undefined,
    @Query('accountsSubGroupId') accountsSubGroupId: number | undefined,
    @Query('accountsControlId') accountsControlId: number | undefined,
    @Query('accountsSubsidiaryId') accountsSubsidiaryId: number | undefined,
    @Res() res: Response,
  ) {
    const data = await this.reportService.getChartOfAccountsReport(user, turfId, {
      accountsGroupId,
      accountsSubGroupId,
      accountsControlId,
      accountsSubsidiaryId,
    });
    return sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Chart of accounts report fetched successfully',
      data,
    });
  }

  @Get('accounts')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async listAccounts(
    @CurrentUser() user: IRequestUser,
    @Query('turfId') turfId: string | undefined,
    @Query('accountsSubsidiaryId') accountsSubsidiaryId: string | undefined,
    @Query('accountsGroupId') accountsGroupId: string | undefined,
    @Query('search') search: string | undefined,
    @Query('sortBy') sortBy: string | undefined,
    @Query('sortOrder') sortOrder: string | undefined,
    @Query('page') page: string | undefined,
    @Query('limit') limit: string | undefined,
    @Res() res: Response,
  ) {
    const result = await this.getService.listAccounts(user, turfId, {
      accountsSubsidiaryId,
      accountsGroupId,
      search,
      sortBy,
      sortOrder,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    return sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Accounts fetched successfully',
      data: result.data,
      meta: result.meta,
    });
  }

  @Post('accounts')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createAccount(@CurrentUser() user: IRequestUser, @Body() body: unknown, @Res() res: Response) {
    const payload = createAccountSchema.parse(body);
    const data = await this.createService.createAccount(user, payload);
    return sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Account created successfully', data });
  }

  @Patch('accounts/:id')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateAccount(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: unknown, @Res() res: Response) {
    const payload = updateAccountSchema.parse(body);
    const data = await this.updateService.updateAccount(user, id, payload);
    return sendResponse(res, { statusCode: status.OK, success: true, message: 'Account updated successfully', data });
  }
}



