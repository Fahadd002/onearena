import { Body, Controller, Get, Param, Patch, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireManagerPermission } from '../../../common/decorators/manager-permission.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermissionGuard } from '../../../common/guards/manager-permission.guard';
import { ManagerPermission, UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { TurfSlotService } from '../turf-slots/turf-slot.service';

import config from '../../../config/index';

@Controller(`${config.apiPrefix}/manager`)
export class ManagerSlotsController {
  constructor(private readonly turfSlotService: TurfSlotService) {}

  @Get('turfs/:turfId/slots')
  @AuthRoles(UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.SLOT_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async listSlots(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Query('date') date: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.turfSlotService.listTurfSlots(user, turfId, { date, activeOnly: false });
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager slots fetched successfully', data });
  }

  @Patch('slots/:slotId')
  @AuthRoles(UserRole.MANAGER)
  @RequireManagerPermission(ManagerPermission.SLOT_MANAGE)
  @UseGuards(CheckAuthGuard, ManagerPermissionGuard)
  async updateSlot(
    @CurrentUser() user: IRequestUser,
    @Param('slotId') slotId: string,
    @Body() body: { active?: boolean; price?: number },
    @Res() res: Response,
  ) {
    const data = await this.turfSlotService.updateSlot(user, slotId, body);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager slot updated successfully', data });
  }
}
