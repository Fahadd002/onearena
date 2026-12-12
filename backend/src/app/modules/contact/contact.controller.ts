import { Body, Controller, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import config from '../../../config/index';
import sendResponse from '../../../shared/sendResponse';
import { ContactService } from './contact.service';
import { contactSchema } from './contact.validation';

@Controller(`${config.apiPrefix}/contact`)
export class ContactController {
  constructor(private readonly service: ContactService) {}

  @Post()
  async send(@Body() body: unknown, @Res() res: Response) {
    const payload = contactSchema.parse(body);
    await this.service.send(payload);

    return sendResponse(res, {
      statusCode: status.OK,
      success: true,
      message: 'Your message has been sent successfully',
      data: null,
    });
  }
}