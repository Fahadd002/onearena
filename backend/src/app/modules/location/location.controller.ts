import { Controller, Get, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import status from 'http-status';
import sendResponse from '../../../shared/sendResponse';
import { LocationService } from './location.service';

import config from '../../../config/index';

@Controller(`${config.apiPrefix}/locations`)
export class LocationController {
  constructor(private readonly service: LocationService) {}

  @Get('divisions')
  async divisions(@Res() res: Response) {
    const data = await this.service.divisions();
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Divisions fetched', data: data.data, meta: data.meta });
  }

  @Get('districts')
  async districts(@Query('divisionId') divisionId: string | undefined, @Res() res: Response) {
    const data = await this.service.districts(divisionId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Districts fetched', data: data.data, meta: data.meta });
  }

  @Get('thanas')
  async thanas(@Query('districtId') districtId: string | undefined, @Res() res: Response) {
    const data = await this.service.thanas(districtId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Thanas fetched', data: data.data, meta: data.meta });
  }

  @Get('areas')
  async areas(@Query('thanaId') thanaId: string | undefined, @Res() res: Response) {
    const data = await this.service.areas(thanaId);
    sendResponse(res, { statusCode: status.OK, success: true, message: 'Areas fetched', data: data.data, meta: data.meta });
  }
}
