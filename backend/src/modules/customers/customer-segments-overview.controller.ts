import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CustomerSegmentsService } from './customer-segments.service';

@Controller('crm/customer-segments')
@UseGuards(JwtAuthGuard)
export class CustomerSegmentsOverviewController {
  constructor(private readonly service: CustomerSegmentsService) {}

  @Get()
  overview(
    @Req() req: { user: { userId: string } },
    @Query('familyCode') familyCode?: string,
    @Query('intermediateSubfamilyCode') intermediateSubfamilyCode?: string,
    @Query('subfamilyCode') subfamilyCode?: string,
  ) {
    return this.service.overview(req.user.userId, {
      familyCode: familyCode?.trim(),
      intermediateSubfamilyCode: intermediateSubfamilyCode?.trim(),
      finalCategories: subfamilyCode?.split(',').map(code => code.trim()).filter(Boolean),
    });
  }
}
