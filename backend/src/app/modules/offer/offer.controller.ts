import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import httpStatus from 'http-status';
import config from '../../../config/index';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { OfferInput, OfferService, OfferUpdateInput } from './offer.service';
import { fileUploader } from '../../helpers/file';
import AppError from '../../../config/errorHelpers/AppError';

const offerImageUploadOptions = fileUploader.multerOptions((req: any) => {
  const userId = req.user?.userId ?? 'unknown';
  return `uploads/offers/${userId}`;
});

@Controller(`${config.apiPrefix}/offers`)
export class OfferController {
  constructor(private readonly offerService: OfferService) {}

  // GET /offers/has-active-coupon?offerOn=BOOKING
  @Get('has-active-coupon')
  async hasActiveCoupon(
    @Query('offerOn') offerOn: 'SUBSCRIPTION' | 'BOOKING',
    @Res() res: Response,
  ) {
    const data = await this.offerService.hasActiveCoupon(offerOn);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: 'Active coupon availability retrieved successfully',
      data,
    });
  }

  // GET /offers/public — list active public offers (optionally by offer-on).
  @Get('public')
  async publicList(@Query('offerOn') offerOn: 'SUBSCRIPTION' | 'BOOKING', @Res() res: Response) {
    const data = await this.offerService.publicList(offerOn);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Active offers retrieved successfully', data });
  }

  // GET /offers/public/offer/:code — fetch an active public offer by code.
  @Get('public/offer/:code')
  async publicByCode(@Param('code') code: string, @Res() res: Response) {
    const data = await this.offerService.publicByCode(code);
    if (!data) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer retrieved successfully', data });
  }

  // GET /offers/public/:id — fetch an active public offer by id.
  @Get('public/:id')
  async publicById(@Param('id') id: string, @Res() res: Response) {
    const data = await this.offerService.publicById(id);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer retrieved successfully', data });
  }

  // POST /offers/validate — preview a subscription coupon's discount.
  @Post('validate')
  @UseGuards(CheckAuthGuard)
  async validate(@CurrentUser() user: IRequestUser, @Body() body: { code: string; planId: string; period: string }, @Res() res: Response) {
    const data = await this.offerService.validateSubscriptionOffer(user, body.code, body.planId, body.period);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer applied successfully', data });
  }

  // POST /offers/validate-booking — preview a booking coupon's discount for the given slots.
  @Post('validate-booking')
  @UseGuards(CheckAuthGuard)
  async validateBooking(
    @CurrentUser() user: IRequestUser,
    @Body() body: { code: string; slots: Array<{ turfId: string; slotDate: string; price: number | string }> },
    @Res() res: Response,
  ) {
    const slots = (body.slots ?? []).map((slot) => ({
      turfId: slot.turfId,
      slotDate: new Date(slot.slotDate),
      price: slot.price,
    }));
    const data = await this.offerService.validateBookingOffer(user, body.code, slots);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer applied successfully', data });
  }

  // POST /offers/upload-image — upload an offer card image (super admin).
  @Post('upload-image')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  @UseInterceptors(FileInterceptor('file', offerImageUploadOptions))
  async uploadImage(
    @CurrentUser() user: IRequestUser,
    @UploadedFile() file: Express.Multer.File,
    @Res() res: Response,
  ) {
    if (!file) throw new AppError(httpStatus.BAD_REQUEST, 'Image file is required');
    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: 'Image uploaded successfully',
      data: { url: `/uploads/offers/${user.userId}/${file.filename}` },
    });
  }

  // GET /offers — paginated, filterable offer list (super admin).
  @Get()
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async list(
    @Query('search') search: string,
    @Query('status') status: string,
    @Query('offerOn') offerOn: string,
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Res() res: Response,
  ) {
    const result = await this.offerService.list({
      search, status, offerOn,
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offers retrieved successfully', data: result.data, meta: result.meta });
  }

  // POST /offers — create an offer (super admin).
  @Post()
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async create(@CurrentUser() user: IRequestUser, @Body() body: OfferInput, @Res() res: Response) {
    const data = await this.offerService.create(user, body);
    sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: 'Offer created successfully', data });
  }

  // GET /offers/available — active USER booking offers available to the caller.
  @Get('available')
  @UseGuards(CheckAuthGuard)
  async available(@CurrentUser() user: IRequestUser, @Query('offerOn') offerOn: any, @Res() res: Response) {
    const data = await this.offerService.available(user, offerOn);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Available offers retrieved successfully', data });
  }


  // GET /offers/:id — fetch one offer (owner-scoped for ADMIN).
  @Get(':id')
  @UseGuards(CheckAuthGuard)
  async getOne(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Res() res: Response) {
    const data = await this.offerService.findById(id, user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer retrieved successfully', data });
  }

  // PATCH /offers/:id — update an offer (super admin).
  @Patch(':id')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async update(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: OfferUpdateInput, @Res() res: Response) {
    const data = await this.offerService.update(user, id, body);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer updated successfully', data });
  }

  // PATCH /offers/:id/status — activate or deactivate an offer (super admin).
  @Patch(':id/status')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async status(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: { status: any }, @Res() res: Response) {
    const data = await this.offerService.setStatus(user, id, body.status);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer status updated successfully', data });
  }

  // DELETE /offers/:id — delete an unused, inactive offer (super admin).
  @Delete(':id')
  @AuthRoles(UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async delete(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Res() res: Response) {
    const data = await this.offerService.delete(user, id);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer deleted successfully', data });
  }
}

@Controller(`${config.apiPrefix}/owner/offers`)
export class OwnerOfferController {
  constructor(private readonly offerService: OfferService) {}

  // GET /owner/offers — list the owner's own booking offers.
  @Get()
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async list(@CurrentUser() user: IRequestUser, @Res() res: Response) {
    const all = await this.offerService.list({ search: undefined, status: undefined, offerOn: 'BOOKING', page: 1, limit: 100 });
    const data = all.data.filter((offer: any) => offer.declaredById === user.userId);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: 'Owner offers retrieved successfully',
      data,
      meta: all.meta,
    });
  }

  // POST /owner/offers — create a booking offer owned by the caller.
  @Post()
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async create(@CurrentUser() user: IRequestUser, @Body() body: OfferInput, @Res() res: Response) {
    const data = await this.offerService.create(user, body);
    sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: 'Owner offer created successfully', data });
  }

  // GET /owner/offers/:id — fetch one of the owner's offers.
  @Get(':id')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async getOne(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Res() res: Response) {
    const data = await this.offerService.findById(id, user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Owner offer retrieved successfully', data });
  }

  // PATCH /owner/offers/:id — update one of the owner's offers.
  @Patch(':id')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async update(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: OfferUpdateInput, @Res() res: Response) {
    const data = await this.offerService.update(user, id, body);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Owner offer updated successfully', data });
  }

  // PATCH /owner/offers/:id/status — activate or deactivate one of the owner's offers.
  @Patch(':id/status')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async status(@CurrentUser() user: IRequestUser, @Param('id') id: string, @Body() body: { status: any }, @Res() res: Response) {
    const data = await this.offerService.setStatus(user, id, body.status);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Owner offer status updated successfully', data });
  }
}

@Controller(`${config.apiPrefix}/users/me`)
export class UserOfferController {
  constructor(private readonly offerService: OfferService) {}


  // GET /users/me/offers — the user's applications, progress, free-slot balance, and gifts.
  @Get('offers')
  @UseGuards(CheckAuthGuard)
  async offers(@CurrentUser() user: IRequestUser, @Res() res: Response) {
    const data = await this.offerService.me(user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'User offers retrieved successfully', data });
  }

  // GET /users/me/rewards — the user's redeemed offer rewards.
  @Get('rewards')
  @UseGuards(CheckAuthGuard)
  async rewards(@CurrentUser() user: IRequestUser, @Res() res: Response) {
    const data = await this.offerService.me(user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'User rewards retrieved successfully', data: data.rewards });
  }

  // GET /users/me/offer-progress — the user's monthly booking milestone progress.
  @Get('offer-progress')
  @UseGuards(CheckAuthGuard)
  async progress(@CurrentUser() user: IRequestUser, @Res() res: Response) {
    const data = await this.offerService.me(user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Offer progress retrieved successfully', data: data.progress });
  }

  // GET /users/me/gifts — the user's gift applications and claim status.
  @Get('gifts')
  @UseGuards(CheckAuthGuard)
  async gifts(@CurrentUser() user: IRequestUser, @Res() res: Response) {
    const data = await this.offerService.listGifts(user);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'User gifts retrieved successfully', data });
  }

  // POST /users/me/gifts/:invoiceOfferId/claim — claim a claimable gift.
  @Post('gifts/:rewardId/claim')
  @UseGuards(CheckAuthGuard)
  async claimGift(
    @CurrentUser() user: IRequestUser,
    @Param('rewardId') rewardId: string,
    @Res() res: Response,
  ) {
    const data = await this.offerService.claimGift(user, rewardId);
    sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: 'Gift claimed successfully', data });
  }

  // POST /users/me/gifts/:invoiceOfferId/cancel — cancel the user's unfulfilled gift claim.
  @Post('gifts/:rewardId/cancel')
  @UseGuards(CheckAuthGuard)
  async cancelGift(
    @CurrentUser() user: IRequestUser,
    @Param('rewardId') rewardId: string,
    @Res() res: Response,
  ) {
    const data = await this.offerService.cancelGift(user, rewardId);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Gift claim cancelled successfully', data });
  }
}

@Controller(`${config.apiPrefix}/admin/gifts`)
export class AdminGiftController {
  constructor(private readonly offerService: OfferService) {}

  // POST /admin/gifts/:invoiceOfferId/fulfill — mark a pending gift claim as fulfilled.
  @Post(':rewardId/fulfill')
  @AuthRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async fulfill(
    @CurrentUser() user: IRequestUser,
    @Param('rewardId') rewardId: string,
    @Res() res: Response,
  ) {
    const data = await this.offerService.fulfillGift(user, rewardId);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Gift fulfilled successfully', data });
  }

  // POST /admin/gifts/:invoiceOfferId/cancel — cancel an unfulfilled gift claim.
  @Post(':rewardId/cancel')
  @AuthRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async cancel(
    @CurrentUser() user: IRequestUser,
    @Param('rewardId') rewardId: string,
    @Res() res: Response,
  ) {
    const data = await this.offerService.cancelGift(user, rewardId);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: 'Gift claim cancelled successfully', data });
  }
}