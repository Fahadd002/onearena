/*
  Warnings:

  - The values [OTHERS] on the enum `PaymentMethod` will be removed. If these variants are still used in the database, this will fail.

*/
-- CreateEnum
CREATE TYPE "IpnStatus" AS ENUM ('VALID', 'FAILED', 'CANCELLED', 'EXPIRED', 'UNATTEMPTED');

-- AlterEnum
BEGIN;
CREATE TYPE "PaymentMethod_new" AS ENUM ('BKASH', 'ROKET', 'NAGAD', 'CASH', 'SSL_COMMERZ');
ALTER TABLE "payment" ALTER COLUMN "method" TYPE "PaymentMethod_new" USING ("method"::text::"PaymentMethod_new");
ALTER TABLE "payment_phone_number" ALTER COLUMN "method" TYPE "PaymentMethod_new" USING ("method"::text::"PaymentMethod_new");
ALTER TYPE "PaymentMethod" RENAME TO "PaymentMethod_old";
ALTER TYPE "PaymentMethod_new" RENAME TO "PaymentMethod";
DROP TYPE "public"."PaymentMethod_old";
COMMIT;

-- AlterTable
ALTER TABLE "account" ALTER COLUMN "issuer" DROP NOT NULL;

-- AlterTable
ALTER TABLE "invoice" ADD COLUMN     "paymentCharge" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "paymentCharge" DECIMAL(12,2),
ADD COLUMN     "totalPayableAmount" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "subscription_log" ADD COLUMN     "purchasedPlanId" TEXT;

-- AlterTable
ALTER TABLE "subscription_price" ADD COLUMN     "allowGatewayCharge" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "sslcommerz_transaction" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "tran_id" TEXT NOT NULL,
    "val_id" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "store_amount" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'BDT',
    "status" TEXT NOT NULL,
    "card_type" TEXT,
    "bank_tran_id" TEXT,
    "raw_response" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sslcommerz_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sslcommerz_transaction_paymentId_key" ON "sslcommerz_transaction"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "sslcommerz_transaction_tran_id_key" ON "sslcommerz_transaction"("tran_id");

-- CreateIndex
CREATE UNIQUE INDEX "sslcommerz_transaction_val_id_key" ON "sslcommerz_transaction"("val_id");

-- CreateIndex
CREATE INDEX "sslcommerz_transaction_tran_id_idx" ON "sslcommerz_transaction"("tran_id");

-- CreateIndex
CREATE INDEX "sslcommerz_transaction_val_id_idx" ON "sslcommerz_transaction"("val_id");

-- CreateIndex
CREATE INDEX "sslcommerz_transaction_status_idx" ON "sslcommerz_transaction"("status");

-- CreateIndex
CREATE INDEX "subscription_log_purchasedPlanId_idx" ON "subscription_log"("purchasedPlanId");

-- AddForeignKey
ALTER TABLE "sslcommerz_transaction" ADD CONSTRAINT "sslcommerz_transaction_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_log" ADD CONSTRAINT "subscription_log_purchasedPlanId_fkey" FOREIGN KEY ("purchasedPlanId") REFERENCES "subscription_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
