import { Module } from '@nestjs/common';
import { SalesDocumentsController } from './sales-documents.controller';
import { SalesDocumentsService } from './sales-documents.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { ProductMarginService } from './product-margin.service';

@Module({
  imports: [PrismaModule],
  controllers: [SalesDocumentsController],
  providers: [SalesDocumentsService, ProductMarginService],
  exports: [SalesDocumentsService, ProductMarginService],
})
export class SalesDocumentsModule {}
