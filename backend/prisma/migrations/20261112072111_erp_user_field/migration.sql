-- AlterTable
ALTER TABLE "turf_manager" ALTER COLUMN "alternativeNumber" DROP NOT NULL,
ALTER COLUMN "emergencyContactName" DROP NOT NULL,
ALTER COLUMN "emergencyContactNumber" DROP NOT NULL,
ALTER COLUMN "emergencyContactRelation" DROP NOT NULL,
ALTER COLUMN "nidImage" DROP NOT NULL,
ALTER COLUMN "nidNumber" DROP NOT NULL,
ALTER COLUMN "permanentAddress" DROP NOT NULL,
ALTER COLUMN "presentAddress" DROP NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "erpCustomerId" TEXT;
