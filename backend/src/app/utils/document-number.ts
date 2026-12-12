import { Prisma } from '../../generated/prisma/client';

type NumberingTransaction = Prisma.TransactionClient;

// Turf documents use a per-turf sequence with a short turf code (INV-3F9A-2026-00001);
// subscription documents use the global sequence (INV-2026-00001).
export async function nextDocumentNumber(
  tx: NumberingTransaction,
  prefix: 'INV' | 'PAY'| 'BK',
  turfId?: string | null,
  year = new Date().getUTCFullYear(),
): Promise<string> {
  const key = `${prefix}-${year}`;

  if (turfId) {
    const counter = await tx.turfNumberingCounter.upsert({
      where: { key_turfId: { key, turfId } },
      create: { key, turfId, currentValue: 1 },
      update: { currentValue: { increment: 1 } },
      select: { currentValue: true },
    });

    const turfCode = turfId.replace(/-/g, '').slice(0, 4).toUpperCase();

    return `${prefix}-${turfCode}-${year}-${String(counter.currentValue).padStart(5, '0')}`;
  }

  const counter = await tx.numberingCounter.upsert({
    where: { key },
    create: { key, currentValue: 1 },
    update: { currentValue: { increment: 1 } },
    select: { currentValue: true },
  });

  return `${key}-${String(counter.currentValue).padStart(5, '0')}`;
}