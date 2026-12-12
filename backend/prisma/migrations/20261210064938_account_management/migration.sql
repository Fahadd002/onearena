-- CreateTable
CREATE TABLE "Setup_AccountsGroup" (
    "accountsGroupId" BIGSERIAL NOT NULL,
    "code" VARCHAR(2) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "balanceType" VARCHAR(2) NOT NULL,
    "isDefault" VARCHAR(1) NOT NULL DEFAULT 'Y',

    CONSTRAINT "Setup_AccountsGroup_pkey" PRIMARY KEY ("accountsGroupId")
);

-- CreateTable
CREATE TABLE "Setup_AccountsSubGroup" (
    "accountsSubGroupId" BIGINT NOT NULL,
    "accountsGroupId" BIGINT NOT NULL,
    "code" VARCHAR(3) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "turfId" TEXT,
    "entryBy" TEXT NOT NULL,

    CONSTRAINT "Setup_AccountsSubGroup_pkey" PRIMARY KEY ("accountsSubGroupId")
);

-- CreateTable
CREATE TABLE "Setup_AccountsControl" (
    "accountsControlId" BIGINT NOT NULL,
    "accountsSubGroupId" BIGINT NOT NULL,
    "code" VARCHAR(3) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "turfId" TEXT,
    "entryBy" TEXT NOT NULL,

    CONSTRAINT "Setup_AccountsControl_pkey" PRIMARY KEY ("accountsControlId")
);

-- CreateTable
CREATE TABLE "Setup_AccountsSubsidiary" (
    "accountsSubsidiaryId" BIGINT NOT NULL,
    "accountsControlId" BIGINT NOT NULL,
    "code" VARCHAR(3) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "turfId" TEXT,
    "entryBy" TEXT NOT NULL,

    CONSTRAINT "Setup_AccountsSubsidiary_pkey" PRIMARY KEY ("accountsSubsidiaryId")
);

-- CreateTable
CREATE TABLE "Setup_Accounts" (
    "accountsId" BIGINT NOT NULL,
    "accountsSubsidiaryId" BIGINT NOT NULL,
    "code" VARCHAR(4) NOT NULL,
    "fullCode" VARCHAR(15) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "openingDate" TIMESTAMP(3) NOT NULL,
    "openingBalance" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "balanceType" VARCHAR(2) NOT NULL,
    "turfId" TEXT,
    "turfOwnerId" TEXT NOT NULL,
    "entryBy" TEXT NOT NULL,
    "entryDate" TIMESTAMP(3) NOT NULL,
    "categorizationId" SMALLINT,
    "editedBy" TEXT,
    "editedDate" TIMESTAMP(3),

    CONSTRAINT "Setup_Accounts_pkey" PRIMARY KEY ("accountsId")
);

-- CreateIndex
CREATE INDEX "Setup_AccountsSubGroup_accountsGroupId_idx" ON "Setup_AccountsSubGroup"("accountsGroupId");

-- CreateIndex
CREATE INDEX "Setup_AccountsSubGroup_turfId_idx" ON "Setup_AccountsSubGroup"("turfId");

-- CreateIndex
CREATE INDEX "Setup_AccountsSubGroup_entryBy_idx" ON "Setup_AccountsSubGroup"("entryBy");

-- CreateIndex
CREATE INDEX "Setup_AccountsControl_accountsSubGroupId_idx" ON "Setup_AccountsControl"("accountsSubGroupId");

-- CreateIndex
CREATE INDEX "Setup_AccountsControl_turfId_idx" ON "Setup_AccountsControl"("turfId");

-- CreateIndex
CREATE INDEX "Setup_AccountsControl_entryBy_idx" ON "Setup_AccountsControl"("entryBy");

-- CreateIndex
CREATE INDEX "Setup_AccountsSubsidiary_accountsControlId_idx" ON "Setup_AccountsSubsidiary"("accountsControlId");

-- CreateIndex
CREATE INDEX "Setup_AccountsSubsidiary_turfId_idx" ON "Setup_AccountsSubsidiary"("turfId");

-- CreateIndex
CREATE INDEX "Setup_AccountsSubsidiary_entryBy_idx" ON "Setup_AccountsSubsidiary"("entryBy");

-- CreateIndex
CREATE INDEX "Setup_Accounts_accountsSubsidiaryId_idx" ON "Setup_Accounts"("accountsSubsidiaryId");

-- CreateIndex
CREATE INDEX "Setup_Accounts_turfId_idx" ON "Setup_Accounts"("turfId");

-- CreateIndex
CREATE INDEX "Setup_Accounts_entryBy_idx" ON "Setup_Accounts"("entryBy");

-- CreateIndex
CREATE INDEX "Setup_Accounts_editedBy_idx" ON "Setup_Accounts"("editedBy");

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubGroup" ADD CONSTRAINT "Setup_AccountsSubGroup_accountsGroupId_fkey" FOREIGN KEY ("accountsGroupId") REFERENCES "Setup_AccountsGroup"("accountsGroupId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubGroup" ADD CONSTRAINT "Setup_AccountsSubGroup_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubGroup" ADD CONSTRAINT "Setup_AccountsSubGroup_entryBy_fkey" FOREIGN KEY ("entryBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsControl" ADD CONSTRAINT "Setup_AccountsControl_accountsSubGroupId_fkey" FOREIGN KEY ("accountsSubGroupId") REFERENCES "Setup_AccountsSubGroup"("accountsSubGroupId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsControl" ADD CONSTRAINT "Setup_AccountsControl_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsControl" ADD CONSTRAINT "Setup_AccountsControl_entryBy_fkey" FOREIGN KEY ("entryBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubsidiary" ADD CONSTRAINT "Setup_AccountsSubsidiary_accountsControlId_fkey" FOREIGN KEY ("accountsControlId") REFERENCES "Setup_AccountsControl"("accountsControlId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubsidiary" ADD CONSTRAINT "Setup_AccountsSubsidiary_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_AccountsSubsidiary" ADD CONSTRAINT "Setup_AccountsSubsidiary_entryBy_fkey" FOREIGN KEY ("entryBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_Accounts" ADD CONSTRAINT "Setup_Accounts_accountsSubsidiaryId_fkey" FOREIGN KEY ("accountsSubsidiaryId") REFERENCES "Setup_AccountsSubsidiary"("accountsSubsidiaryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_Accounts" ADD CONSTRAINT "Setup_Accounts_turfId_fkey" FOREIGN KEY ("turfId") REFERENCES "turf"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_Accounts" ADD CONSTRAINT "Setup_Accounts_entryBy_fkey" FOREIGN KEY ("entryBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setup_Accounts" ADD CONSTRAINT "Setup_Accounts_editedBy_fkey" FOREIGN KEY ("editedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
