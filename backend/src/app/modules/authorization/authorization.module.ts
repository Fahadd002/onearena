import { Module } from '@nestjs/common';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import { AuthorizationService } from './authorization.service';
import { AuthorizationController } from './authorization.controller';
import { ManagerSlotsController } from './manager-slots.controller';
import { TurfSlotModule } from '../turf-slots/turf-slot.module';

@Module({
  imports: [TurfSlotModule],
  controllers: [AuthorizationController, ManagerSlotsController],
  providers: [AuthorizationService, CheckAuthGuard, ManagerPermissionGuard],
  exports: [AuthorizationService, ManagerPermissionGuard],
})
export class AuthorizationModule {}
