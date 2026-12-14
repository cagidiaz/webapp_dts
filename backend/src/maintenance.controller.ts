import { Body, Controller, Get, Header, Put, Req, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { Roles } from './auth/roles.decorator';
import { RolesGuard } from './auth/roles.guard';
import { PrismaService } from './prisma/prisma.service';

class MaintenanceUpdate {
  @IsBoolean()
  enabled!: boolean;
}

@Controller('maintenance')
@UseGuards(JwtAuthGuard)
export class MaintenanceController {
  private readonly environment =
    process.env.PULSE_ENVIRONMENT?.trim() || process.env.NODE_ENV || 'development';

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async status() {
    const [row] = await this.prisma.$queryRaw<{ enabled: boolean }[]>`
      SELECT enabled FROM pulse_internal.maintenance
      WHERE environment = ${this.environment}
    `;
    return { enabled: row?.enabled ?? false };
  }

  @Put()
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async update(@Body() body: MaintenanceUpdate, @Req() req: { user: { userId: string } }) {
    const [row] = await this.prisma.$queryRaw<{ enabled: boolean }[]>`
      INSERT INTO pulse_internal.maintenance (environment, enabled, changed_by)
      VALUES (${this.environment}, ${body.enabled}, ${req.user.userId}::uuid)
      ON CONFLICT (environment) DO UPDATE SET
        enabled = EXCLUDED.enabled, changed_by = EXCLUDED.changed_by, changed_at = now()
      RETURNING enabled
    `;
    return row;
  }
}
