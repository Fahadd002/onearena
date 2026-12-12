import { Module } from '@nestjs/common';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { RefundController } from './refund.controller';
import { RefundService } from './refund.service';
import { OfferModule } from '../offer/offer.module';

@Module({
  imports: [OfferModule],
  controllers: [RefundController],
  providers: [RefundService, CheckAuthGuard],
  exports: [RefundService],
})
export class RefundModule {}
