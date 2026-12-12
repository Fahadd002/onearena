/*
  Warnings:

  - You are about to drop the column `couponDetailId` on the `invoice` table. All the data in the column will be lost.
  - You are about to drop the column `paymentCharge` on the `invoice` table. All the data in the column will be lost.
  - You are about to drop the column `paymentCharge` on the `payment` table. All the data in the column will be lost.
  - You are about to drop the `coupon` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `coupon_detail` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[offerId]` on the table `booking` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ChargeMode" AS ENUM ('P', 'F');

-- CreateEnum
CREATE TYPE "OfferDeclaredBy" AS ENUM ('SUPER_ADMIN', 'OWNER');

-- CreateEnum
CREATE TYPE "OfferAudience" AS ENUM ('OWNER', 'USER');

-- CreateEnum
CREATE TYPE "OfferOn" AS ENUM ('SUBSCRIPTION', 'BOOKING');

-- CreateEnum
CREATE TYPE "OfferBenefitType" AS ENUM ('DISCOUNT', 'GIFT', 'FREE_BOOKING', 'FREE_SUBSCRIPTION');

-- CreateEnum
CREATE TYPE "OfferDiscountType" AS ENUM ('FIXED', 'PERCENTAGE');

-- CreateEnum
CREATE TYPE "OfferEligibilityType" AS ENUM ('ALL_USERS', 'FIRST_BOOKING', 'FIRST_SUBSCRIPTION', 'MINIMUM_MONTHS_SUBSCRIPTION', 'MINIMUM_BOOKINGS');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "InvoiceOfferStatus" AS ENUM ('RESERVED', 'APPLIED', 'REDEEMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OfferRewardStatus" AS ENUM ('EARNED', 'CLAIMED', 'FULFILLED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "coupon" DROP CONSTRAINT "coupon_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "coupon_detail" DROP CONSTRAINT "coupon_detail_couponId_fkey";

-- DropForeignKey
ALTER TABLE "coupon_detail" DROP CONSTRAINT "coupon_detail_subscriptionPriceId_fkey";

-- DropForeignKey
ALTER TABLE "coupon_detail" DROP CONSTRAINT "coupon_detail_turfId_fkey";

-- DropForeignKey
ALTER TABLE "invoice" DROP CONSTRAINT "invoice_couponDetailId_fkey";

-- DropIndex
DROP INDEX "invoice_couponDetailId_idx";

-- AlterTable
ALTER TABLE "booking" ADD COLUMN     "offerId" TEXT;

-- AlterTable
ALTER TABLE "invoice" DROP COLUMN "couponDetailId",
DROP COLUMN "paymentCharge",
ADD COLUMN     "chargeMode" "ChargeMode",
ADD COLUMN     "chargeValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gatewayCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gatewayChargeConfigId" TEXT;

-- AlterTable
ALTER TABLE "payment" DROP COLUMN "paymentCharge",
ADD COLUMN     "chargeMode" "ChargeMode",
ADD COLUMN     "chargeValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gatewayCharge" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gatewayChargeConfigId" TEXT;

-- DropTable
DROP TABLE "coupon";

-- DropTable
DROP TABLE "coupon_detail";

-- DropEnum
DROP TYPE "CouponFor";

-- CreateTable
CREATE TABLE "gateway_charge" (
    "id" TEXT NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "chargeValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "chargeMode" "ChargeMode" NOT NULL,

    CONSTRAINT "gateway_charge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" VARCHAR(20),
    "description" TEXT NOT NULL,
    "cardImage" TEXT,
    "declaredBy" "OfferDeclaredBy" NOT NULL,
    "declaredById" TEXT NOT NULL,
    "offerOn" "OfferOn" NOT NULL,
    "audience" "OfferAudience" NOT NULL,
    "eligibilityType" "OfferEligibilityType" NOT NULL,
    "campaignStarts" TIMESTAMP(3) NOT NULL,
    "campaignEnds" TIMESTAMP(3),
    "couponApplicableDateFrom" TIMESTAMP(3),
    "couponApplicableDateTo" TIMESTAMP(3),
    "usageLimit" INTEGER,
    "usageLimitPerUser" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "status" "OfferStatus" NOT NULL DEFAULT 'INACTIVE',
    "termsAndCondition" TEXT,
    "minimumBookings" INTEGER,
    "minimumFixedPeriod" "FixedPeriod",
    "benefitType" "OfferBenefitType" NOT NULL,
    "giftName" TEXT,
    "giftQuantity" INTEGER,
    "freeSlotQuantity" INTEGER,
    "freeSubscriptionMonths" INTEGER,
    "discountType" "OfferDiscountType",
    "discountValue" DECIMAL(12,2),
    "allowAllTurf" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer_details" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "discountType" "OfferDiscountType",
    "discountValue" DECIMAL(12,2),
    "turfId" TEXT,
    "subscriptionPriceId" TEXT,

    CONSTRAINT "offer_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_offer" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "offerId" TEXT,
    "userId" TEXT NOT NULL,
    "status" "InvoiceOfferStatus" NOT NULL DEFAULT 'APPLIED',
    "reservedUntil" TIMESTAMP(3),
    "redeemedAt" TIMESTAMP(3),
    "offerName" TEXT NOT NULL,
    "offerCode" TEXT,
    "declaredBy" "OfferDeclaredBy" NOT NULL,
    "declaredById" TEXT NOT NULL,
    "benefitType" "OfferBenefitType" NOT NULL,
    "discountType" "OfferDiscountType",
    "discountValue" DECIMAL(12,2),
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer_reward" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "bookingId" TEXT,
    "subscriptionLogId" TEXT,
    "monthKey" VARCHAR(7) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "OfferRewardStatus" NOT NULL DEFAULT 'EARNED',
    "benefitType" "OfferBenefitType" NOT NULL,
    "giftName" TEXT,
    "giftQuantity" INTEGER,
    "claimedAt" TIMESTAMP(3),
    "fulfilledAt" TIMESTAMP(3),
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offer_reward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offer_status_campaignStarts_campaignEnds_idx" ON "offer"("status", "campaignStarts", "campaignEnds");

-- CreateIndex
CREATE INDEX "offer_declaredBy_declaredById_idx" ON "offer"("declaredBy", "declaredById");

-- CreateIndex
CREATE INDEX "offer_audience_offerOn_idx" ON "offer"("audience", "offerOn");

-- CreateIndex
CREATE UNIQUE INDEX "offer_code_declaredById_key" ON "offer"("code", "declaredById");

-- CreateIndex
CREATE INDEX "offer_details_turfId_idx" ON "offer_details"("turfId");

-- CreateIndex
CREATE INDEX "offer_details_subscriptionPriceId_idx" ON "offer_details"("subscriptionPriceId");

-- CreateIndex
CREATE UNIQUE INDEX "offer_details_offerId_turfId_key" ON "offer_details"("offerId", "turfId");

-- CreateIndex
CREATE INDEX "invoice_offer_invoiceId_idx" ON "invoice_offer"("invoiceId");

-- CreateIndex
CREATE INDEX "invoice_offer_offerId_idx" ON "invoice_offer"("offerId");

-- CreateIndex
CREATE INDEX "invoice_offer_userId_status_idx" ON "invoice_offer"("userId", "status");

-- CreateIndex
CREATE INDEX "offer_reward_userId_status_monthKey_idx" ON "offer_reward"("userId", "status", "monthKey");

-- CreateIndex
CREATE INDEX "offer_reward_offerId_status_idx" ON "offer_reward"("offerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "offer_reward_bookingId_offerId_key" ON "offer_reward"("bookingId", "offerId");

-- CreateIndex
CREATE UNIQUE INDEX "offer_reward_subscriptionLogId_offerId_key" ON "offer_reward"("subscriptionLogId", "offerId");

-- CreateIndex
CREATE UNIQUE INDEX "booking_offerId_key" ON "booking"("offerId");

-- CreateIndex
CREATE INDEX "invoice_gatewayChargeConfigId_idx" ON "invoice"("gatewayChargeConfigId");

-- CreateIndex
CREATE INDEX "payment_gatewayChargeConfigId_idx" ON "payment"("gatewayChargeConfigId");

-- AddForeignKey
ALTER TABLE "booking" ADD CONSTRAINT "booking_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "offer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_gatewayChargeConfigId_fkey" FOREIGN KEY ("gatewayChargeConfigId") REFERENCES "gateway_charge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_gatewayChargeConfigId_fkey" FOREIGN KEY ("gatewayChargeConfigId") REFERENCES "gateway_charge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer" ADD CONSTRAINT "offer_declaredById_fkey" FOREIGN KEY ("declaredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_details" ADD CONSTRAINT "offer_details_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "offer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_details" ADD CONSTRAINT "offer_details_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_details" ADD CONSTRAINT "offer_details_subscriptionPriceId_fkey" FOREIGN KEY ("subscriptionPriceId") REFERENCES "subscription_price"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_offer" ADD CONSTRAINT "invoice_offer_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_offer" ADD CONSTRAINT "invoice_offer_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_offer" ADD CONSTRAINT "invoice_offer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_reward" ADD CONSTRAINT "offer_reward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_reward" ADD CONSTRAINT "offer_reward_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_reward" ADD CONSTRAINT "offer_reward_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_reward" ADD CONSTRAINT "offer_reward_subscriptionLogId_fkey" FOREIGN KEY ("subscriptionLogId") REFERENCES "subscription_log"("id") ON DELETE CASCADE ON UPDATE CASCADE;
