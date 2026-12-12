/*
  Warnings:

  - The column `mobile` on the `booking` table is renamed to `bookingPhone` (existing data is preserved).
  - Made the column `paymentCharge` on table `invoice` required. This step will fail if there are existing NULL values in that column.
  - Made the column `paymentCharge` on table `payment` required. This step will fail if there are existing NULL values in that column.
  - Made the column `totalPayableAmount` on table `payment` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FIXED_AMOUNT');

-- CreateEnum
CREATE TYPE "CouponFor" AS ENUM ('S', 'B');

-- AlterTable
ALTER TABLE "booking" RENAME COLUMN "mobile" TO "bookingPhone";
ALTER TABLE "booking" ADD COLUMN     "bookingName" TEXT;

-- AlterTable
ALTER TABLE "invoice" ADD COLUMN     "couponDetailId" TEXT;
ALTER TABLE "invoice" ADD COLUMN     "totalPaid" DECIMAL(12,2) NOT NULL DEFAULT 0;
UPDATE "invoice" SET "paymentCharge" = 0 WHERE "paymentCharge" IS NULL;
ALTER TABLE "invoice" ALTER COLUMN "paymentCharge" SET NOT NULL;
ALTER TABLE "invoice" ALTER COLUMN "paymentCharge" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "totalPaid" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "payment" ALTER COLUMN "amount" SET DEFAULT 0;
UPDATE "payment" SET "paymentCharge" = 0 WHERE "paymentCharge" IS NULL;
ALTER TABLE "payment" ALTER COLUMN "paymentCharge" SET NOT NULL;
ALTER TABLE "payment" ALTER COLUMN "paymentCharge" SET DEFAULT 0;
UPDATE "payment" SET "totalPayableAmount" = 0 WHERE "totalPayableAmount" IS NULL;
ALTER TABLE "payment" ALTER COLUMN "totalPayableAmount" SET NOT NULL;
ALTER TABLE "payment" ALTER COLUMN "totalPayableAmount" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "coupon" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "couponFor" "CouponFor" NOT NULL,
    "isForFirstUses" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT NOT NULL,
    "cardImage" TEXT,
    "termsAndCondition" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usageLimit" INTEGER,
    "usageLimitPerUser" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "coupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_detail" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "discountType" "DiscountType" NOT NULL,
    "discountValue" DECIMAL(10,2) NOT NULL,
    "subscriptionPriceId" TEXT,
    "turfId" TEXT,

    CONSTRAINT "coupon_detail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coupon_code_idx" ON "coupon"("code");

-- CreateIndex
CREATE INDEX "coupon_active_startsAt_expiresAt_idx" ON "coupon"("active", "startsAt", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_code_createdBy_key" ON "coupon"("code", "createdBy");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_detail_subscriptionPriceId_key" ON "coupon_detail"("subscriptionPriceId");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_detail_turfId_key" ON "coupon_detail"("turfId");

-- CreateIndex
CREATE INDEX "coupon_detail_couponId_idx" ON "coupon_detail"("couponId");

-- CreateIndex
CREATE INDEX "invoice_couponDetailId_idx" ON "invoice"("couponDetailId");

-- AddForeignKey
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_detail" ADD CONSTRAINT "coupon_detail_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "coupon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_detail" ADD CONSTRAINT "coupon_detail_subscriptionPriceId_fkey" FOREIGN KEY ("subscriptionPriceId") REFERENCES "subscription_price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_detail" ADD CONSTRAINT "coupon_detail_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_couponDetailId_fkey" FOREIGN KEY ("couponDetailId") REFERENCES "coupon_detail"("id") ON DELETE SET NULL ON UPDATE CASCADE;









