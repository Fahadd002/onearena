import { ChargeMode, PaymentMethod } from '../../generated/prisma/enums';
import { Prisma } from '../../generated/prisma/client';
import prisma from '../../shared/prisma';

// Fetch the gateway charge configuration for a given payment method.
export async function getGatewayChargeConfig(paymentMethod: PaymentMethod) {
  return prisma.gatewayCharge.findFirst({ where: { paymentMethod } });
}

// Compute the gateway charge for a base amount using the configured mode
// (percentage of the amount or a fixed amount).
export function computeGatewayCharge(
  config: { chargeMode: ChargeMode; chargeValue: Prisma.Decimal } | null,
  baseAmount: Prisma.Decimal | number,
): Prisma.Decimal {
  if (!config) return new Prisma.Decimal(0);

  const base = new Prisma.Decimal(baseAmount.toString());

  if (config.chargeMode === ChargeMode.F) {
    return new Prisma.Decimal(config.chargeValue.toFixed(2));
  }

  return new Prisma.Decimal(base.mul(config.chargeValue).div(100).toFixed(2));
}