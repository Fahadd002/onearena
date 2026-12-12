import { Module } from '@nestjs/common';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { SetupAccountController } from './setup-account.controller';
import { SetupAccountCreateService } from './setup-account.create.service';
import { SetupAccountGetService } from './setup-account.get.service';
import { SetupAccountHelper } from './setup-account.helper';
import { SetupAccountReportService } from './setup-account.report.service';
import { SetupAccountUpdateService } from './setup-account.update.service';

@Module({
  controllers: [SetupAccountController],
  providers: [SetupAccountHelper, SetupAccountGetService, SetupAccountReportService, SetupAccountCreateService, SetupAccountUpdateService, CheckAuthGuard],
})
export class SetupAccountModule {}
