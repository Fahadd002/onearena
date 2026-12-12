import { Injectable } from '@nestjs/common';
import status from 'http-status';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SetupAccountHelper, IdValue } from './setup-account.helper';

type SubGroupPayload = { accountsGroupId?: IdValue; name?: string; code?: string };
type ControlPayload = { accountsSubGroupId?: IdValue; name?: string; code?: string };
type SubsidiaryPayload = { accountsControlId?: IdValue; name?: string; code?: string };
type AccountPayload = {
  accountsSubsidiaryId?: IdValue;
  name?: string;
  openingDate?: string | Date;
  openingBalance?: number | string;
  balanceType?: string;
  categorizationId?: number | null;
  code?: string;
  fullCode?: string;
};

@Injectable()
export class SetupAccountUpdateService {
  constructor(private readonly helper: SetupAccountHelper) {}

  async updateSubGroup(user: IRequestUser, id: string, payload: SubGroupPayload) {
    const subGroupId = this.helper.toBigInt(id, 'id');
    const existing = await prisma.accountsSubGroup.findUnique({ where: { accountsSubGroupId: subGroupId } });
    if (!existing) throw new AppError(status.NOT_FOUND, 'Can not edit selected sub-group. Because of invalid Id provided.');
    if (existing.entryBy !== user.userId) throw new AppError(status.FORBIDDEN, 'Access denied');
    await this.helper.assertTurfAccess(user, existing.turfId);

    const accountsGroupId = payload.accountsGroupId !== undefined
      ? this.helper.toBigInt(payload.accountsGroupId, 'accountsGroupId')
      : existing.accountsGroupId;
    if (payload.accountsGroupId !== undefined) await this.helper.assertGroupExists(accountsGroupId);

    const name = payload.name !== undefined ? payload.name.trim() : existing.name;
    const duplicate = await prisma.accountsSubGroup.findFirst({
      where: {
        turfId: existing.turfId,
        accountsGroupId,
        name: { equals: name, mode: 'insensitive' },
        NOT: { accountsSubGroupId: subGroupId },
      },
      select: { accountsSubGroupId: true },
    });
    if (duplicate) throw new AppError(status.BAD_REQUEST, 'Duplicate accounts sub group name under selected group.');

    const updated = await prisma.accountsSubGroup.update({
      where: { accountsSubGroupId: subGroupId },
      data: {
        accountsGroupId,
        name,
        ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      },
      include: { accountsGroup: true },
    });
    return this.helper.serialize(updated);
  }

  async updateControl(user: IRequestUser, id: string, payload: ControlPayload) {
    const controlId = this.helper.toBigInt(id, 'id');
    const existing = await prisma.accountsControl.findUnique({ where: { accountsControlId: controlId } });
    if (!existing) throw new AppError(status.NOT_FOUND, 'Can not edit selected accounts control. Because of invalid Id provided.');
    if (existing.entryBy !== user.userId) throw new AppError(status.FORBIDDEN, 'Access denied');
    await this.helper.assertTurfAccess(user, existing.turfId);

    const accountsSubGroupId = payload.accountsSubGroupId !== undefined
      ? this.helper.toBigInt(payload.accountsSubGroupId, 'accountsSubGroupId')
      : existing.accountsSubGroupId;
    if (payload.accountsSubGroupId !== undefined) await this.helper.assertSubGroupInTurf(accountsSubGroupId, existing.turfId, user.userId);

    const name = payload.name !== undefined ? payload.name.trim() : existing.name;
    const duplicate = await prisma.accountsControl.findFirst({
      where: {
        turfId: existing.turfId,
        accountsSubGroupId,
        name: { equals: name, mode: 'insensitive' },
        NOT: { accountsControlId: controlId },
      },
      select: { accountsControlId: true },
    });
    if (duplicate) throw new AppError(status.BAD_REQUEST, 'Duplicate accounts control name under selected sub group.');

    const updated = await prisma.accountsControl.update({
      where: { accountsControlId: controlId },
      data: {
        accountsSubGroupId,
        name,
        ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      },
      include: { accountsSubGroup: true },
    });
    return this.helper.serialize(updated);
  }

  async updateSubsidiary(user: IRequestUser, id: string, payload: SubsidiaryPayload) {
    const subsidiaryId = this.helper.toBigInt(id, 'id');
    const existing = await prisma.accountsSubsidiary.findUnique({ where: { accountsSubsidiaryId: subsidiaryId } });
    if (!existing) throw new AppError(status.NOT_FOUND, 'Can not edit selected subsidiary. Because of invalid Id provided.');
    if (existing.entryBy !== user.userId) throw new AppError(status.FORBIDDEN, 'Access denied');
    await this.helper.assertTurfAccess(user, existing.turfId);

    const accountsControlId = payload.accountsControlId !== undefined
      ? this.helper.toBigInt(payload.accountsControlId, 'accountsControlId')
      : existing.accountsControlId;
    if (payload.accountsControlId !== undefined) await this.helper.assertControlInTurf(accountsControlId, existing.turfId, user.userId);

    const name = payload.name !== undefined ? payload.name.trim() : existing.name;
    const duplicate = await prisma.accountsSubsidiary.findFirst({
      where: {
        turfId: existing.turfId,
        accountsControlId,
        name: { equals: name, mode: 'insensitive' },
        NOT: { accountsSubsidiaryId: subsidiaryId },
      },
      select: { accountsSubsidiaryId: true },
    });
    if (duplicate) throw new AppError(status.BAD_REQUEST, 'Duplicate accounts subsidiary name under selected control.');

    const updated = await prisma.accountsSubsidiary.update({
      where: { accountsSubsidiaryId: subsidiaryId },
      data: {
        accountsControlId,
        name,
        ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      },
      include: { accountsControl: true },
    });
    return this.helper.serialize(updated);
  }

  async updateAccount(user: IRequestUser, id: string, payload: AccountPayload) {
    const accountId = this.helper.toBigInt(id, 'id');
    const existing = await prisma.setupAccounts.findUnique({ where: { accountsId: accountId } });
    if (!existing) throw new AppError(status.NOT_FOUND, 'Can not edit selected accounts. Because of invalid Id provided.');
    if (existing.entryBy !== user.userId) throw new AppError(status.FORBIDDEN, 'Access denied');
    await this.helper.assertTurfAccess(user, existing.turfId);

    const accountsSubsidiaryId = payload.accountsSubsidiaryId !== undefined
      ? this.helper.toBigInt(payload.accountsSubsidiaryId, 'accountsSubsidiaryId')
      : existing.accountsSubsidiaryId;

    const subsidiary = await prisma.accountsSubsidiary.findFirst({
      where: { accountsSubsidiaryId, turfId: existing.turfId },
      select: {
        accountsSubsidiaryId: true,
        code: true,
        accountsControl: {
          select: {
            code: true,
            accountsSubGroup: {
              select: { code: true, accountsGroup: { select: { code: true, balanceType: true } } },
            },
          },
        },
      },
    });
    if (!subsidiary) throw new AppError(status.BAD_REQUEST, 'Accounts subsidiary not found for this turf');

    const name = payload.name !== undefined ? payload.name.trim() : existing.name;
    const duplicate = await prisma.setupAccounts.findFirst({
      where: {
        turfId: existing.turfId,
        accountsSubsidiaryId,
        name: { equals: name, mode: 'insensitive' },
        NOT: { accountsId: accountId },
      },
      select: { accountsId: true },
    });
    if (duplicate) throw new AppError(status.BAD_REQUEST, 'Duplicate accounts name under selected subsidiary.');

    const fullCode = `${subsidiary.accountsControl.accountsSubGroup.accountsGroup.code}${subsidiary.accountsControl.accountsSubGroup.code}${subsidiary.accountsControl.code}${subsidiary.code}${existing.code}`;
    const balanceType = subsidiary.accountsControl.accountsSubGroup.accountsGroup.balanceType;

    const updated = await prisma.setupAccounts.update({
      where: { accountsId: accountId },
      data: {
        accountsSubsidiaryId,
        name,
        fullCode,
        balanceType,
        ...(payload.openingDate !== undefined ? { openingDate: this.helper.toDate(payload.openingDate, 'openingDate') } : {}),
        ...(payload.openingBalance !== undefined ? { openingBalance: this.helper.toDecimal(payload.openingBalance) } : {}),
        ...(payload.categorizationId !== undefined ? { categorizationId: payload.categorizationId } : {}),
        ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
        editedBy: user.userId,
        editedDate: this.helper.now(),
      },
      include: { accountsSubsidiary: true },
    });
    return this.helper.serialize(updated);
  }
}



