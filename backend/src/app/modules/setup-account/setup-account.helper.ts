import { Injectable } from '@nestjs/common';
import status from 'http-status';
import { Prisma } from '../../../generated/prisma/client';
import { UserRole } from '../../../generated/prisma/enums';
import config from '../../../config/index';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { getStartOfDayInTimezone } from '../../utils/dateTimeUtils';
import { IRequestUser } from '../../interfaces/requestUser.interface';

export type IdValue = string | number | bigint;

@Injectable()
export class SetupAccountHelper {
  async assertTurfAccess(user: IRequestUser, turfId: string | null) {
    if (!turfId) {
      if (user.role === UserRole.SUPER_ADMIN) return null;
      throw new AppError(status.BAD_REQUEST, 'Turf is required');
    }
    const turf = await prisma.turf.findFirst({
      where: { id: turfId },
      select: { id: true, ownerId: true, createdAt: true },
    });
    if (!turf) throw new AppError(status.NOT_FOUND, 'Turf not found');
    if (user.role === UserRole.SUPER_ADMIN) return turf;
    if (user.role !== UserRole.ADMIN || turf.ownerId !== user.userId) {
      throw new AppError(status.FORBIDDEN, 'Turf access denied');
    }
    return turf;
  }

  async assertGroupExists(accountsGroupId: IdValue) {
    const row = await prisma.accountsGroup.findUnique({
      where: { accountsGroupId: this.toBigInt(accountsGroupId, 'accountsGroupId') },
      select: { accountsGroupId: true },
    });
    if (!row) throw new AppError(status.BAD_REQUEST, 'Accounts group not found');
  }

  async assertSubGroupInTurf(accountsSubGroupId: IdValue, turfId: string | null, entryBy: string) {
    const row = await prisma.accountsSubGroup.findFirst({
      where: { accountsSubGroupId: this.toBigInt(accountsSubGroupId, 'accountsSubGroupId'), turfId: turfId ?? null, entryBy },
      select: { accountsSubGroupId: true },
    });
    if (!row) throw new AppError(status.BAD_REQUEST, 'Accounts sub-group not found for this turf');
  }

  async assertControlInTurf(accountsControlId: IdValue, turfId: string | null, entryBy: string) {
    const row = await prisma.accountsControl.findFirst({
      where: { accountsControlId: this.toBigInt(accountsControlId, 'accountsControlId'), turfId: turfId ?? null, entryBy },
      select: { accountsControlId: true },
    });
    if (!row) throw new AppError(status.BAD_REQUEST, 'Accounts control not found for this turf');
  }

  async assertSubsidiaryInTurf(accountsSubsidiaryId: IdValue, turfId: string | null, entryBy: string) {
    const row = await prisma.accountsSubsidiary.findFirst({
      where: { accountsSubsidiaryId: this.toBigInt(accountsSubsidiaryId, 'accountsSubsidiaryId'), turfId: turfId ?? null, entryBy },
      select: { accountsSubsidiaryId: true },
    });
    if (!row) throw new AppError(status.BAD_REQUEST, 'Accounts subsidiary not found for this turf');
  }

  nextIndex(existingIds: bigint[]): bigint {
    const set = new Set(existingIds.map((id) => id.toString()));
    let next = BigInt(1);
    while (set.has(next.toString())) {
      next += BigInt(1);
    }
    return next;
  }

  toBigInt(value: IdValue, field: string): bigint {
    if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
      throw new AppError(status.BAD_REQUEST, `${field} is required`);
    }
    try {
      return BigInt(value);
    } catch {
      throw new AppError(status.BAD_REQUEST, `${field} must be a valid integer`);
    }
  }

  toDecimal(value: number | string) {
    if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
      throw new AppError(status.BAD_REQUEST, 'Invalid decimal value');
    }
    return new Prisma.Decimal(value);
  }

  toDate(value: string | Date, field: string): Date {
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        throw new AppError(status.BAD_REQUEST, `${field} must be a valid date`);
      }
      return value;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return getStartOfDayInTimezone(trimmed, this.timezone());
      }
      const date = new Date(trimmed);
      if (Number.isNaN(date.getTime())) {
        throw new AppError(status.BAD_REQUEST, `${field} must be a valid date`);
      }
      return date;
    }

    throw new AppError(status.BAD_REQUEST, `${field} must be a valid date`);
  }

  timezone(): string {
    return config.timezone || 'Asia/Dhaka';
  }

  now(): Date {
    return new Date();
  }

  serialize<T>(data: T): T {
    return JSON.parse(
      JSON.stringify(data, (_key, value) => (typeof value === 'bigint' ? value.toString() : value)),
    ) as T;
  }
}
