import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import status from 'http-status';
import AppError from '../../../config/errorHelpers/AppError';
import { fileUploader, resolveFilePath } from '../../helpers/file';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { ManagerPermission, UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { AuthorizationService } from './authorization.service';

const managerUploadOptions = fileUploader.multerOptions(
  (req: { user?: { userId?: string } }) =>
    `uploads/managers/${req.user?.userId ?? 'unassigned'}`,
);

import config from '../../../config/index';

@Controller(`${config.apiPrefix}/owner`)
export class AuthorizationController {
  constructor(private readonly service: AuthorizationService) {}

  @Get('managers')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async managers(
    @CurrentUser() user: IRequestUser,
    @Query() query: { search?: string; turfId?: string; sortBy?: string; sortOrder?: string; page?: string; limit?: string },
    @Res() res: Response,
  ) {
    const data = await this.service.listManagers(user, {
      ...query,
      page: query.page ? Number(query.page) : undefined,
      limit: query.limit ? Number(query.limit) : undefined,
    });
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Managers fetched successfully', data });
  }

  @Get('turfs/:turfId/managers')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async assignments(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Res() res: Response,
  ) {
    const data = await this.service.listAssignments(user, turfId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager assignments fetched successfully', data });
  }

  @Get('turfs/:turfId/managers/:managerId')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async getAssignment(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Param('managerId') managerId: string,
    @Res() res: Response,
  ) {
    const data = await this.service.getAssignment(user, turfId, managerId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager details fetched successfully', data });
  }

  @Get('turfs/:turfId/managers/:managerId/nid-image')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async nidImage(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Param('managerId') managerId: string,
    @Res() res: Response,
  ) {
    const assignment = await this.service.getAssignment(user, turfId, managerId);
    if (!assignment.nidImage) {
      throw new AppError(status.NOT_FOUND, 'NID image not found');
    }
    return res.sendFile(resolveFilePath(assignment.nidImage), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  @Post('turfs/:turfId/managers')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'profileImage', maxCount: 1 },
    { name: 'nidImage', maxCount: 1 },
  ], managerUploadOptions))
  async assign(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Body() body: Record<string, string>,
    @UploadedFiles() files: {
      profileImage?: Express.Multer.File[];
      nidImage?: Express.Multer.File[];
    },
    @Res() res: Response,
  ) {
    const data = await this.service.createManager(
      user,
      turfId,
      {
        ...body,
        permissions: parsePermissions(body.permissions),
      },
      {
        profileImage: files.profileImage?.[0]
          ? `/uploads/managers/${user.userId}/${files.profileImage[0].filename}`
          : undefined,
        nidImage: files.nidImage?.[0]
          ? `/uploads/managers/${user.userId}/${files.nidImage[0].filename}`
          : undefined,
      },
    );
    sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Manager assigned successfully', data });
  }

  @Patch('turfs/:turfId/managers/:managerId')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  @UseInterceptors(FileFieldsInterceptor([
    { name: 'profileImage', maxCount: 1 },
    { name: 'nidImage', maxCount: 1 },
  ], managerUploadOptions))
  async updateProfile(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Param('managerId') managerId: string,
    @Body() body: Record<string, string>,
    @UploadedFiles() files: {
      profileImage?: Express.Multer.File[];
      nidImage?: Express.Multer.File[];
    },
    @Res() res: Response,
  ) {
    const data = await this.service.updateProfile(user, turfId, managerId, body, {
      profileImage: files.profileImage?.[0]
        ? `/uploads/managers/${user.userId}/${files.profileImage[0].filename}`
        : undefined,
      nidImage: files.nidImage?.[0]
        ? `/uploads/managers/${user.userId}/${files.nidImage[0].filename}`
        : undefined,
    });
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager profile updated successfully', data });
  }

  @Patch('turfs/:turfId/managers/:managerId/permissions')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async updatePermissions(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Param('managerId') managerId: string,
    @Body('permissions') permissions: ManagerPermission[],
    @Res() res: Response,
  ) {
    const data = await this.service.updatePermissions(user, turfId, managerId, permissions);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager permissions updated successfully', data });
  }

  @Patch('turfs/:turfId/managers/:managerId/status')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async updateStatus(
    @CurrentUser() user: IRequestUser,
    @Param('turfId') turfId: string,
    @Param('managerId') managerId: string,
    @Body('active') active: boolean,
    @Res() res: Response,
  ) {
    const data = await this.service.updateStatus(user, turfId, managerId, active);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Manager status updated successfully', data });
  }
}

function parsePermissions(value?: string): ManagerPermission[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      throw new AppError(status.BAD_REQUEST, 'Permissions must be an array');
    }
    return parsed as ManagerPermission[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(status.BAD_REQUEST, 'Permissions must be valid JSON');
  }
}
