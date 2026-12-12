import { Injectable } from '@nestjs/common';
import status from 'http-status';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { generateNumberCode, nextCodeFromRows } from '../../utils/generateNumberCode';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SetupAccountHelper, IdValue } from './setup-account.helper';

type SubGroupPayload = {
  accountsSubGroupId?: IdValue;
  accountsGroupId: IdValue;
  name: string;
  turfId?: string | null;
  code?: string;
};

type ControlPayload = {
  accountsControlId?: IdValue;
  accountsSubGroupId: IdValue;
  name: string;
  turfId?: string | null;
  code?: string;
};

type SubsidiaryPayload = {
  accountsSubsidiaryId?: IdValue;
  accountsControlId: IdValue;
  name: string;
  turfId?: string | null;
  code?: string;
};

type AccountPayload = {
  accountsId?: IdValue;
  accountsSubsidiaryId: IdValue;
  name: string;
  openingDate?: string | Date;
  openingBalance?: number | string;
  balanceType?: string;
  turfId?: string | null;
  categorizationId?: number | null;
  code?: string;
  fullCode?: string;
};

@Injectable()
export class SetupAccountCreateService {
  constructor(private readonly helper: SetupAccountHelper) {}

  async createSubGroup(user: IRequestUser, payload: SubGroupPayload) {
    const turfId = payload.turfId ?? null;
    await this.helper.assertTurfAccess(user, turfId);
    const accountsGroupId = this.helper.toBigInt(payload.accountsGroupId, 'accountsGroupId');
    await this.helper.assertGroupExists(accountsGroupId);

    const name = payload.name.trim();
    const duplicate = await prisma.accountsSubGroup.findFirst({
      where: { turfId, entryBy: user.userId, accountsGroupId, name: { equals: name, mode: 'insensitive' } },
      select: { accountsSubGroupId: true },
    });
    if (duplicate) {
      throw new AppError(status.BAD_REQUEST, 'Duplicate accounts sub group name under selected group.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const [idRows, codeRows] = await Promise.all([
        tx.accountsSubGroup.findMany({ select: { accountsSubGroupId: true } }),
        tx.accountsSubGroup.findMany({ where: { turfId, entryBy: user.userId }, select: { code: true } }),
      ]);
      const accountsSubGroupId = payload.accountsSubGroupId
        ? this.helper.toBigInt(payload.accountsSubGroupId, 'accountsSubGroupId')
        : this.helper.nextIndex(idRows.map((r) => r.accountsSubGroupId));
      const code = nextCodeFromRows(codeRows.map((r) => r.code), 3);

      return tx.accountsSubGroup.create({
        data: {
          accountsSubGroupId,
          accountsGroupId,
          name,
          turfId,
          entryBy: user.userId,
          code,
        },
        include: { accountsGroup: true },
      });
    });

    return this.helper.serialize(created);
  }

  async createControl(user: IRequestUser, payload: ControlPayload) {
    const turfId = payload.turfId ?? null;
    await this.helper.assertTurfAccess(user, turfId);
    const accountsSubGroupId = this.helper.toBigInt(payload.accountsSubGroupId, 'accountsSubGroupId');
    await this.helper.assertSubGroupInTurf(accountsSubGroupId, turfId, user.userId);

    const name = payload.name.trim();
    const duplicate = await prisma.accountsControl.findFirst({
      where: { turfId, entryBy: user.userId, accountsSubGroupId, name: { equals: name, mode: 'insensitive' } },
      select: { accountsControlId: true },
    });
    if (duplicate) {
      throw new AppError(status.BAD_REQUEST, 'Duplicate accounts control name under selected sub group.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const [idRows, codeRows] = await Promise.all([
        tx.accountsControl.findMany({ select: { accountsControlId: true } }),
        tx.accountsControl.findMany({ where: { turfId, entryBy: user.userId }, select: { code: true } }),
      ]);
      const accountsControlId = payload.accountsControlId
        ? this.helper.toBigInt(payload.accountsControlId, 'accountsControlId')
        : this.helper.nextIndex(idRows.map((r) => r.accountsControlId));
      const code = nextCodeFromRows(codeRows.map((r) => r.code), 3);

      return tx.accountsControl.create({
        data: {
          accountsControlId,
          accountsSubGroupId,
          name,
          turfId,
          entryBy: user.userId,
          code,
        },
        include: { accountsSubGroup: true },
      });
    });

    return this.helper.serialize(created);
  }

  async createSubsidiary(user: IRequestUser, payload: SubsidiaryPayload) {
    const turfId = payload.turfId ?? null;
    await this.helper.assertTurfAccess(user, turfId);
    const accountsControlId = this.helper.toBigInt(payload.accountsControlId, 'accountsControlId');
    await this.helper.assertControlInTurf(accountsControlId, turfId, user.userId);

    const name = payload.name.trim();
    const duplicate = await prisma.accountsSubsidiary.findFirst({
      where: { turfId, entryBy: user.userId, accountsControlId, name: { equals: name, mode: 'insensitive' } },
      select: { accountsSubsidiaryId: true },
    });
    if (duplicate) {
      throw new AppError(status.BAD_REQUEST, 'Duplicate accounts subsidiary name under selected control.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const [idRows, codeRows] = await Promise.all([
        tx.accountsSubsidiary.findMany({ select: { accountsSubsidiaryId: true } }),
        tx.accountsSubsidiary.findMany({ where: { turfId, entryBy: user.userId }, select: { code: true } }),
      ]);
      const accountsSubsidiaryId = payload.accountsSubsidiaryId
        ? this.helper.toBigInt(payload.accountsSubsidiaryId, 'accountsSubsidiaryId')
        : this.helper.nextIndex(idRows.map((r) => r.accountsSubsidiaryId));
      const code = nextCodeFromRows(codeRows.map((r) => r.code), 3);

      return tx.accountsSubsidiary.create({
        data: {
          accountsSubsidiaryId,
          accountsControlId,
          name,
          turfId,
          entryBy: user.userId,
          code,
        },
        include: { accountsControl: true },
      });
    });

    return this.helper.serialize(created);
  }

  async createAccount(user: IRequestUser, payload: AccountPayload) {
    const turfId = payload.turfId ?? null;
    const turf = await this.helper.assertTurfAccess(user, turfId);
    const accountsSubsidiaryId = this.helper.toBigInt(payload.accountsSubsidiaryId, 'accountsSubsidiaryId');

    const subsidiary = await prisma.accountsSubsidiary.findFirst({
      where: { accountsSubsidiaryId, turfId, entryBy: user.userId },
      select: {
        accountsSubsidiaryId: true,
        code: true,
        accountsControl: {
          select: {
            code: true,
            accountsSubGroup: {
              select: {
                code: true,
                accountsGroup: { select: { code: true, balanceType: true } },
              },
            },
          },
        },
      },
    });
    if (!subsidiary) {
      throw new AppError(status.BAD_REQUEST, 'Accounts subsidiary not found for this turf');
    }

    const name = payload.name.trim();
    const duplicate = await prisma.setupAccounts.findFirst({
      where: { turfId, entryBy: user.userId, accountsSubsidiaryId, name: { equals: name, mode: 'insensitive' } },
      select: { accountsId: true },
    });
    if (duplicate) {
      throw new AppError(status.BAD_REQUEST, 'Duplicate accounts name under selected subsidiary.');
    }

    const created = await prisma.$transaction(async (tx) => {
      const [idRows, codeRows] = await Promise.all([
        tx.setupAccounts.findMany({ select: { accountsId: true } }),
        tx.setupAccounts.findMany({ where: { turfId, entryBy: user.userId }, select: { code: true } }),
      ]);

      const lastCode = codeRows.reduce((max, row) => {
        const n = Number.parseInt(row.code, 10);
        if (Number.isNaN(n)) return max;
        return n > max ? n : max;
      }, 0);
      const lastId = idRows.reduce((max, row) => (row.accountsId > max ? row.accountsId : max), BigInt(0));

      const generatedCode = generateNumberCode(4, String(lastCode));
      const fullCode = `${subsidiary.accountsControl.accountsSubGroup.accountsGroup.code}${subsidiary.accountsControl.accountsSubGroup.code}${subsidiary.accountsControl.code}${subsidiary.code}${generatedCode}`;
      const accountsId = payload.accountsId ? this.helper.toBigInt(payload.accountsId, 'accountsId') : lastId + BigInt(1);
      const balanceType = subsidiary.accountsControl.accountsSubGroup.accountsGroup.balanceType;

      return tx.setupAccounts.create({
        data: {
          accountsId,
          accountsSubsidiaryId,
          name,
          openingDate: turf?.createdAt ?? this.helper.now(),
          openingBalance: this.helper.toDecimal(payload.openingBalance ?? 0),
          balanceType,
          turfId,
          turfOwnerId: turf?.ownerId ?? user.userId,
          entryBy: user.userId,
          entryDate: this.helper.now(),
          categorizationId: payload.categorizationId ?? null,
          code: generatedCode,
          fullCode,
        },
        include: { accountsSubsidiary: true },
      });
    });

    return this.helper.serialize(created);
  }
}


