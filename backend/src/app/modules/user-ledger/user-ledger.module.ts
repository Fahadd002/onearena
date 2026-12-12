import { Module } from '@nestjs/common';
import { UserLedgerService } from './user-ledger.service';
import { UserLedgerController } from './user-ledger.controller';

@Module({
  controllers: [UserLedgerController],
  providers: [UserLedgerService],
  exports: [UserLedgerService],
})
export class UserLedgerModule {}