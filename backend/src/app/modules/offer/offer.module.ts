import { Module } from '@nestjs/common';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { AdminGiftController, OfferController, OwnerOfferController, UserOfferController } from './offer.controller';
import { OfferService } from './offer.service';

@Module({
  controllers: [OfferController, OwnerOfferController, UserOfferController, AdminGiftController],
  providers: [OfferService, CheckAuthGuard],
  exports: [OfferService],
})
export class OfferModule {}
