import { Controller, Post, Body, Res, Get, Param, Ip, Query } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import { AuthRoles } from '../../../common/decorators/auth-roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { UseGuards } from '@nestjs/common';
import { CheckAuthGuard } from '../../../common/guards/check-auth.guard';
import { FixedPeriod, UserRole } from '../../../generated/prisma/enums';
import sendResponse from '../../../shared/sendResponse';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { SubscriptionPaymentService } from './subscription-payment.service';
import { IpnPayload } from '../../../types/sslCommerz';
import { isIpnIpAllowed } from './ipn-validator';
import config from '../../../config';

@Controller(`${config.apiPrefix}/subscription`)
export class SubscriptionPaymentController {
  constructor(private readonly sslcommerzService: SubscriptionPaymentService) {}

  @Post('free-offer')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async activateFreeOffer(
    @CurrentUser() user: IRequestUser,
    @Body() body: { planId: string; billingPeriod: FixedPeriod; couponCode: string },
    @Res() res: Response,
  ) {
    const data = await this.sslcommerzService.activateFreeSubscriptionOffer(
      user, body.planId, body.billingPeriod, body.couponCode,
    );
    sendResponse(res, { statusCode: status.CREATED, success: true, message: 'Free subscription activated', data });
  }

  // SSL Commerz Payment Initiate
  @Post('initiate')
  @AuthRoles(UserRole.ADMIN)
  @UseGuards(CheckAuthGuard)
  async initiateSubscription(
    @CurrentUser() user: IRequestUser,
    @Body() body: {
      planId: string;
      billingPeriod: FixedPeriod;
      returnTo?: 'owner-profile' | 'dashboard';
      couponCode?: string;
    },
    @Res() res: Response,
  ) {
    const data = await this.sslcommerzService.initiateSubscriptionCheckout(
      user, body.planId, body.billingPeriod, body.returnTo, body.couponCode,
    );
    sendResponse(res, {
      statusCode: status.CREATED,
      success: true,
      message: 'SSLCommerz checkout initiated',
      data,
    });
  }

  @Post('ipn')
  async handleSubscriptionIPN(@Body() data: IpnPayload, @Ip() clientIp: string, @Res() res: Response) {
    if (!isIpnIpAllowed(clientIp)) {
      return res.status(403).type('text').send('IP not allowed');
    }
    try {
      await this.sslcommerzService.handleSubscriptionIPN(data);
      return res.status(200).type('text').send('IPN processed successfully');
    } catch (error) {
      console.error('SSLCommerz subscription IPN failed:', error);
      return res.status(400).type('text').send('IPN processing failed');
    }
  }

  @Post('return/:outcome')
  async subscriptionReturn(
    @Param('outcome') outcome: string,
    @Query('returnTo') returnTo: string | undefined,
    @Body() body: IpnPayload,
    @Res() res: Response,
  ) {
    const redirect = new URL(returnTo === 'dashboard'
      ? '/admin/dashboard/my-subscription'
      : '/owner-profile/subscription', config.frontendUrl);
    if (outcome === 'success') {
      try {
        const reward = await this.sslcommerzService.settleSubscriptionPayment(body.val_id || '', body.tran_id || '');
        redirect.searchParams.set('payment', 'success');
        if (reward?.rewardMessage) {
          redirect.searchParams.set('rewardMessage', reward.rewardMessage);
          if (reward.reward.giftName) redirect.searchParams.set('giftName', reward.reward.giftName);
          if (reward.reward.giftQuantity) redirect.searchParams.set('giftQuantity', String(reward.reward.giftQuantity));
        }
      } catch (error) {
        console.error('SSLCommerz subscription return verification failed:', error);
        redirect.searchParams.set('payment', 'pending');
      }
    } else if (outcome === 'fail' || outcome === 'cancel') {
      if (body.verify_sign && body.verify_key) {
        try {
          await this.sslcommerzService.handleSubscriptionIPN(body);
        } catch (error) {
          console.error('SSLCommerz subscription return notification failed:', error);
        }
      }
      redirect.searchParams.set('payment', outcome);
    } else {
      return res.status(404).send('Unknown payment outcome');
    }
    return res.redirect(303, redirect.toString());
  }

  @Get('payment/validate/:valId')
  @AuthRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @UseGuards(CheckAuthGuard)
  async validatePayment(
    @CurrentUser() user: IRequestUser,
    @Param('valId') valId: string,
    @Res() res: Response,
  ) {
    const data = await this.sslcommerzService.validateSubscriptionPaymentForUser(user, valId);

    sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Payment validated successfully',
      data,
    });
  }
}
