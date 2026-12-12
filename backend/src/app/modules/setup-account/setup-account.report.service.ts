import { Injectable } from '@nestjs/common';
import status from 'http-status';
import { Prisma } from '../../../generated/prisma/client';
import { UserRole } from '../../../generated/prisma/enums';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { accountsCategorizationList } from '../../utils/commonList';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SetupAccountHelper } from './setup-account.helper';

@Injectable()
export class SetupAccountReportService {
  constructor(private readonly helper: SetupAccountHelper) {}

  async getChartOfAccountsReport(
    user: IRequestUser,
    turfId?: string,
    options?: { accountsGroupId?: number | string; accountsSubGroupId?: number | string; accountsControlId?: number | string; accountsSubsidiaryId?: number | string },
  ) {
    let turfIdValue: string | null = null;
    if (user.role !== UserRole.SUPER_ADMIN) {
      const turf = await this.helper.assertTurfAccess(user, turfId ?? null);
      if (!turf) throw new AppError(status.BAD_REQUEST, 'Turf is required');
      turfIdValue = turf.id;
    }

    let company: { name: string; address: string; email: string; phone: string };
    if (user.role === UserRole.SUPER_ADMIN) {
      company = {
        name: 'TurfBook',
        address: 'House#396, Road#29, New DOHS, Mohakhali, Dhaka',
        email: 'info.onersys@gmail.com',
        phone: '01847418502',
      };
    } else {
      const ownerProfile = await prisma.ownerProfile.findUnique({
        where: { userId: user.userId },
        select: { companyName: true, bussinessEmail: true, contactNumber: true, address: true },
      });
      company = {
        name: ownerProfile?.companyName || '',
        address: ownerProfile?.address || '',
        email: ownerProfile?.bussinessEmail || '',
        phone: ownerProfile?.contactNumber || '',
      };
    }

    const subsidiaryFilter = options?.accountsSubsidiaryId
      ? { accountsSubsidiaryId: this.helper.toBigInt(options.accountsSubsidiaryId, 'accountsSubsidiaryId') }
      : {};

    const controlFilter: Prisma.AccountsControlWhereInput = {
      ...(options?.accountsControlId
        ? { accountsControlId: this.helper.toBigInt(options.accountsControlId, 'accountsControlId') }
        : {}),
      ...(options?.accountsSubGroupId
        ? { accountsSubGroupId: this.helper.toBigInt(options.accountsSubGroupId, 'accountsSubGroupId') }
        : {}),
      ...(options?.accountsGroupId
        ? { accountsSubGroup: { accountsGroupId: this.helper.toBigInt(options.accountsGroupId, 'accountsGroupId') } }
        : {}),
    };

    const hasControlFilter = Object.keys(controlFilter).length > 0;

    const where: Prisma.SetupAccountsWhereInput = {
      turfId: turfIdValue,
      entryBy: user.userId,
      ...subsidiaryFilter,
      ...(hasControlFilter ? { accountsSubsidiary: { accountsControl: controlFilter } } : {}),
    };

    const rows = await prisma.setupAccounts.findMany({
      where,
      include: {
        turf: { select: { name: true } },
        accountsSubsidiary: {
          include: {
            accountsControl: {
              include: {
                accountsSubGroup: {
                  include: { accountsGroup: true },
                },
              },
            },
          },
        },
      },
      orderBy: [
        { accountsSubsidiary: { accountsControl: { accountsSubGroup: { accountsGroup: { name: 'asc' } } } } },
        { accountsSubsidiary: { accountsControl: { accountsSubGroup: { name: 'asc' } } } },
        { accountsSubsidiary: { accountsControl: { name: 'asc' } } },
        { accountsSubsidiary: { name: 'asc' } },
        { name: 'asc' },
      ],
    });

    const categorizations = accountsCategorizationList();
    const headList = rows.map((row) => ({
      groupId: String(row.accountsSubsidiary.accountsControl.accountsSubGroup.accountsGroupId),
      group: row.accountsSubsidiary.accountsControl.accountsSubGroup.accountsGroup.name,
      subGroupId: String(row.accountsSubsidiary.accountsControl.accountsSubGroupId),
      subGroup: row.accountsSubsidiary.accountsControl.accountsSubGroup.name,
      controlId: String(row.accountsSubsidiary.accountsControlId),
      control: row.accountsSubsidiary.accountsControl.name,
      subsidiaryId: String(row.accountsSubsidiaryId),
      subsidiary: row.accountsSubsidiary.name,
      headId: String(row.accountsId),
      head: row.fullCode ? `${row.fullCode} # ${row.name}` : row.name,
      turfName: row.turfId ? row.turf?.name ?? null : null,
      balanceType: row.balanceType,
      categorization: categorizations.find((c) => c.id === row.categorizationId)?.name ?? null,
    }));

    return this.helper.serialize({
      company,
      headList,
    });
  }
}
