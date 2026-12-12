import { Module } from '@nestjs/common';
import { SuperAdminLedgerService } from './super-admin-ledger.service';
import { SuperAdminLedgerController } from './super-admin-ledger.controller';

@Module({
  controllers: [SuperAdminLedgerController],
  providers: [SuperAdminLedgerService],
  exports: [SuperAdminLedgerService],
})
export class SuperAdminLedgerModule {}