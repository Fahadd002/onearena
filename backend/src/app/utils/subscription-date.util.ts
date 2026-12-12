import { FixedPeriod } from '../../generated/prisma/enums';

export function addSubscriptionMonths(startDate: Date, months: number): Date {
  const endDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, 0)).getUTCDate();
  endDate.setUTCDate(Math.min(startDate.getUTCDate(), lastDay));
  return endDate;
}

export function subscriptionEndDate(startDate: Date, period: FixedPeriod, bonusMonths = 0): Date {
  const months = period === FixedPeriod.YEARLY ? 12 :
    period === FixedPeriod.HALF_YEARLY ? 6 :
      period === FixedPeriod.QUARTERLY ? 3 : 1;
  return addSubscriptionMonths(startDate, months + bonusMonths);
}
