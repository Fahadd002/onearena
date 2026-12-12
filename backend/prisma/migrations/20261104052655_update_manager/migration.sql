/*
  Warnings:

  - The values [TURF_VIEW,TURF_CREATE,TURF_UPDATE,TURF_DELETE,SLOT_VIEW,BOOKING_VIEW,FACILITY_VIEW,FACILITY_MANAGE,PACKAGE_VIEW,PACKAGE_MANAGE,REVIEW_VIEW] on the enum `ManagerPermission` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the `manager_profile` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[managerId]` on the table `turf_manager` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `alternativeNumber` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `emergencyContactName` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `emergencyContactNumber` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `emergencyContactRelation` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `nidImage` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `nidNumber` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `permanentAddress` to the `turf_manager` table without a default value. This is not possible if the table is not empty.
  - Added the required column `presentAddress` to the `turf_manager` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "Gender" ADD VALUE 'OTHER';

-- AlterEnum
BEGIN;
CREATE TYPE "ManagerPermission_new" AS ENUM ('TURF_MANAGE', 'SLOT_MANAGE', 'BOOKING_MANAGE', 'REVIEW_MANAGE');
ALTER TABLE "manager_permission_grant" ALTER COLUMN "permission" TYPE "ManagerPermission_new" USING ("permission"::text::"ManagerPermission_new");
ALTER TYPE "ManagerPermission" RENAME TO "ManagerPermission_old";
ALTER TYPE "ManagerPermission_new" RENAME TO "ManagerPermission";
DROP TYPE "public"."ManagerPermission_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "manager_profile" DROP CONSTRAINT "manager_profile_userId_fkey";

-- AlterTable
ALTER TABLE "turf_manager" ADD COLUMN     "alternativeNumber" TEXT NOT NULL,
ADD COLUMN     "emergencyContactName" TEXT NOT NULL,
ADD COLUMN     "emergencyContactNumber" TEXT NOT NULL,
ADD COLUMN     "emergencyContactRelation" TEXT NOT NULL,
ADD COLUMN     "nidImage" TEXT NOT NULL,
ADD COLUMN     "nidNumber" TEXT NOT NULL,
ADD COLUMN     "permanentAddress" TEXT NOT NULL,
ADD COLUMN     "presentAddress" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "address" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "gender" "Gender";

-- DropTable
DROP TABLE "manager_profile";

-- DropEnum
DROP TYPE "PaymentProvider";

-- CreateIndex
CREATE UNIQUE INDEX "turf_manager_managerId_key" ON "turf_manager"("managerId");
