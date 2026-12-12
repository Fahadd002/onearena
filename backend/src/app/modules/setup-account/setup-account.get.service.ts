import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import prisma from '../../../shared/prisma';
import { accountsCategorizationList } from '../../utils/commonList';
import { nextCodeFromRows } from '../../utils/generateNumberCode';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SetupAccountHelper } from './setup-account.helper';

@Injectable()
export class SetupAccountGetService {
  constructor(private readonly helper: SetupAccountHelper) {}

  async listGroups(user: IRequestUser, turfId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const data = await prisma.accountsGroup.findMany({
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });
    return this.helper.serialize(data);
  }

  async listGroupDropdown(user: IRequestUser, turfId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    return prisma.accountsGroup.findMany({
      select: { accountsGroupId: true, name: true },
      orderBy: [{ name: 'asc' }],
    });
  }

  async listCategorizationDropdown(user: IRequestUser, turfId?: string, accountsGroupId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    if (!accountsGroupId) return [];

    const group = await prisma.accountsGroup.findUnique({
      where: { accountsGroupId: this.helper.toBigInt(accountsGroupId, 'accountsGroupId') },
      select: { code: true },
    });
    if (!group) return [];

    const groupCode = group.code.toLowerCase();
    return accountsCategorizationList()
      .filter((x) => x.grp.toLowerCase() === groupCode)
      .sort((a, b) => a.order - b.order)
      .map((x) => ({ label: x.name, value: String(x.id) }));
  }

  async listSubGroups(user: IRequestUser, turfId?: string, accountsGroupId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const data = await prisma.accountsSubGroup.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsGroupId ? { accountsGroupId: this.helper.toBigInt(accountsGroupId, 'accountsGroupId') } : {}),
      },
      include: { accountsGroup: true },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });
    return this.helper.serialize(data);
  }

  async listSubGroupDropdown(user: IRequestUser, turfId?: string, accountsGroupId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    return prisma.accountsSubGroup.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsGroupId ? { accountsGroupId: this.helper.toBigInt(accountsGroupId, 'accountsGroupId') } : {}),
      },
      select: { accountsSubGroupId: true, name: true },
      orderBy: [{ name: 'asc' }],
    });
  }

  async getNextSubGroupCode(user: IRequestUser, turfId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const rows = await prisma.accountsSubGroup.findMany({ where: { turfId: turfId ?? null, entryBy: user.userId }, select: { code: true } });
    return { code: nextCodeFromRows(rows.map((r) => r.code), 3) };
  }

  async listControls(user: IRequestUser, turfId?: string, accountsSubGroupId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const data = await prisma.accountsControl.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsSubGroupId ? { accountsSubGroupId: this.helper.toBigInt(accountsSubGroupId, 'accountsSubGroupId') } : {}),
      },
      include: { accountsSubGroup: { include: { accountsGroup: true } } },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });
    return this.helper.serialize(data);
  }

  async listControlDropdown(user: IRequestUser, turfId?: string, accountsSubGroupId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    return prisma.accountsControl.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsSubGroupId ? { accountsSubGroupId: this.helper.toBigInt(accountsSubGroupId, 'accountsSubGroupId') } : {}),
      },
      select: { accountsControlId: true, name: true },
      orderBy: [{ name: 'asc' }],
    });
  }

  async getNextControlCode(user: IRequestUser, turfId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const rows = await prisma.accountsControl.findMany({ where: { turfId: turfId ?? null, entryBy: user.userId }, select: { code: true } });
    return { code: nextCodeFromRows(rows.map((r) => r.code), 3) };
  }

  async listSubsidiaries(user: IRequestUser, turfId?: string, accountsControlId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const data = await prisma.accountsSubsidiary.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsControlId ? { accountsControlId: this.helper.toBigInt(accountsControlId, 'accountsControlId') } : {}),
      },
      include: { accountsControl: { include: { accountsSubGroup: { include: { accountsGroup: true } } } } },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });
    return this.helper.serialize(data);
  }

  async listSubsidiaryDropdown(user: IRequestUser, turfId?: string, accountsControlId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    return prisma.accountsSubsidiary.findMany({
      where: {
        turfId: turfId ?? null,
        entryBy: user.userId,
        ...(accountsControlId ? { accountsControlId: this.helper.toBigInt(accountsControlId, 'accountsControlId') } : {}),
      },
      select: { accountsSubsidiaryId: true, name: true },
      orderBy: [{ name: 'asc' }],
    });
  }

  async getNextSubsidiaryCode(user: IRequestUser, turfId?: string) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const rows = await prisma.accountsSubsidiary.findMany({ where: { turfId: turfId ?? null, entryBy: user.userId }, select: { code: true } });
    return { code: nextCodeFromRows(rows.map((r) => r.code), 3) };
  }

  async listAccounts(
    user: IRequestUser,
    turfId?: string,
    options?: { accountsSubsidiaryId?: string; accountsGroupId?: string; search?: string; sortBy?: string; sortOrder?: string; page?: number; limit?: number },
  ) {
    await this.helper.assertTurfAccess(user, turfId ?? null);
    const term = options?.search?.trim();
    const page = options?.page && options.page > 0 ? options.page : 1;
    const limit = options?.limit && options.limit > 0 ? options.limit : 10;
    const skip = (page - 1) * limit;
    const direction = options?.sortOrder === 'desc' ? 'desc' : 'asc';

    const orderBy: Prisma.SetupAccountsOrderByWithRelationInput = (() => {
      switch (options?.sortBy) {
        case 'group':
          return { accountsSubsidiary: { accountsControl: { accountsSubGroup: { accountsGroup: { name: direction } } } } };
        case 'subGroup':
          return { accountsSubsidiary: { accountsControl: { accountsSubGroup: { name: direction } } } };
        case 'control':
          return { accountsSubsidiary: { accountsControl: { name: direction } } };
        case 'subsidiary':
          return { accountsSubsidiary: { name: direction } };
        case 'openingBalance':
          return { openingBalance: direction };
        case 'code':
          return { code: direction };
        case 'name':
        default:
          return { name: direction };
      }
    })();

    const where = {
      turfId: turfId ?? null,
      entryBy: user.userId,
      ...(options?.accountsSubsidiaryId
        ? { accountsSubsidiaryId: this.helper.toBigInt(options.accountsSubsidiaryId, 'accountsSubsidiaryId') }
        : {}),
      ...(options?.accountsGroupId
        ? {
            accountsSubsidiary: {
              accountsControl: {
                accountsSubGroup: {
                  accountsGroupId: this.helper.toBigInt(options.accountsGroupId, 'accountsGroupId'),
                },
              },
            },
          }
        : {}),
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' as const } },
              { code: { contains: term, mode: 'insensitive' as const } },
              { fullCode: { contains: term, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [data, total] = await prisma.$transaction([
      prisma.setupAccounts.findMany({
        where,
        include: {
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
        orderBy,
        skip,
        take: limit,
      }),
      prisma.setupAccounts.count({ where }),
    ]);

    const categorizations = accountsCategorizationList();
    const mapped = data.map((row) => ({
      ...row,
      categorizationName: categorizations.find((c) => c.id === row.categorizationId)?.name ?? null,
    }));

    return {
      data: this.helper.serialize(mapped),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

}

