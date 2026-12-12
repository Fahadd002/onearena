/*
  Warnings:

  - A unique constraint covering the columns `[areaId]` on the table `turf` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `areaId` to the `turf` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "turf" ADD COLUMN     "areaId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "divisions" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "bnName" TEXT,
    "slug" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "divisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "districts" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "bnName" TEXT,
    "slug" TEXT,
    "postalCode" TEXT,
    "latitude" DECIMAL(13,10),
    "longitude" DECIMAL(13,10),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "divisionId" TEXT NOT NULL,

    CONSTRAINT "districts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thanas" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "bnName" TEXT,
    "slug" TEXT,
    "postalCode" TEXT,
    "latitude" DECIMAL(13,10),
    "longitude" DECIMAL(13,10),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "type" TEXT,
    "parentUpazilaId" TEXT,
    "districtId" TEXT NOT NULL,

    CONSTRAINT "thanas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "bnName" TEXT,
    "slug" TEXT,
    "postalCode" TEXT,
    "latitude" DECIMAL(13,10),
    "longitude" DECIMAL(13,10),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "thanaId" TEXT NOT NULL,
    "turfId" TEXT,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "divisions_name_key" ON "divisions"("name");

-- CreateIndex
CREATE INDEX "divisions_name_idx" ON "divisions"("name");

-- CreateIndex
CREATE INDEX "districts_divisionId_idx" ON "districts"("divisionId");

-- CreateIndex
CREATE UNIQUE INDEX "districts_name_divisionId_key" ON "districts"("name", "divisionId");

-- CreateIndex
CREATE INDEX "thanas_districtId_idx" ON "thanas"("districtId");

-- CreateIndex
CREATE UNIQUE INDEX "thanas_name_districtId_key" ON "thanas"("name", "districtId");

-- CreateIndex
CREATE UNIQUE INDEX "areas_turfId_key" ON "areas"("turfId");

-- CreateIndex
CREATE INDEX "areas_thanaId_idx" ON "areas"("thanaId");

-- CreateIndex
CREATE UNIQUE INDEX "areas_name_thanaId_key" ON "areas"("name", "thanaId");

-- CreateIndex
CREATE UNIQUE INDEX "turf_areaId_key" ON "turf"("areaId");

-- CreateIndex
CREATE INDEX "turf_areaId_idx" ON "turf"("areaId");

-- AddForeignKey
ALTER TABLE "districts" ADD CONSTRAINT "districts_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thanas" ADD CONSTRAINT "thanas_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "districts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_thanaId_fkey" FOREIGN KEY ("thanaId") REFERENCES "thanas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turf" ADD CONSTRAINT "turf_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
