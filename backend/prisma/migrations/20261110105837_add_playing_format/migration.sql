-- Production-safe migration: no data loss/reset; preserves existing values.

-- Enum (safe if already present)
ALTER TYPE "ManagerPermission" ADD VALUE IF NOT EXISTS 'SHOW_LEDGER';

-- Review default only (does not change existing row values)
ALTER TABLE "review" ALTER COLUMN "isHidden" SET DEFAULT true;

-- Add/align playingFormat without removing or resetting existing turf data.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'turf' AND column_name = 'playingFormat'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'turf' AND column_name = 'playing_format'
    ) THEN
      ALTER TABLE "turf" RENAME COLUMN "playing_format" TO "playingFormat";
    ELSE
      ALTER TABLE "turf" ADD COLUMN "playingFormat" VARCHAR(100);
    END IF;
  END IF;
END $$;

ALTER TABLE "turf" ALTER COLUMN "playingFormat" TYPE VARCHAR(100);

-- Backfill only missing/blank values; existing values are preserved.
UPDATE "turf"
SET "playingFormat" = '5-a-side'
WHERE "playingFormat" IS NULL OR btrim("playingFormat") = '';

ALTER TABLE "turf" ALTER COLUMN "playingFormat" SET NOT NULL;

-- CreateTable (safe if already present)
CREATE TABLE IF NOT EXISTS "turf_numbering_counter" (
    "key" TEXT NOT NULL,
    "turfId" TEXT NOT NULL,
    "currentValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "turf_numbering_counter_pkey" PRIMARY KEY ("key","turfId")
);

-- CreateIndex (safe if already present)
CREATE INDEX IF NOT EXISTS "booking_bookingNumber_idx" ON "booking"("bookingNumber");
CREATE INDEX IF NOT EXISTS "invoice_invoiceNumber_idx" ON "invoice"("invoiceNumber");
CREATE INDEX IF NOT EXISTS "payment_paymentNumber_idx" ON "payment"("paymentNumber");

-- AddForeignKey (safe if already present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'turf_numbering_counter_turfId_fkey'
  ) THEN
    ALTER TABLE "turf_numbering_counter"
      ADD CONSTRAINT "turf_numbering_counter_turfId_fkey"
      FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
