import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AppController } from './app.controller';
import { MaintenanceController } from './maintenance.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SalesModule } from './modules/sales/sales.module';
import { CustomersModule } from './modules/customers/customers.module';
import { ProductsModule } from './modules/products/products.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { SalesOrdersModule } from './modules/sales-orders/sales-orders.module';
import { SalesDocumentsModule } from './modules/sales-documents/sales-documents.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { CrmActivitiesModule } from './modules/crm-activities/crm-activities.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { ExchangeSyncModule } from './modules/exchange-sync/exchange-sync.module';
import { ProspectsModule } from './modules/prospects/prospects.module';
import { DocumentationModule } from './modules/documentation/documentation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        join(process.cwd(), '.env'),
        join(process.cwd(), 'backend', '.env'),
        join(__dirname, '..', '.env'),
        join(__dirname, '..', '..', '.env'),
        '.env',
        'backend/.env',
      ],
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'frontend', 'dist'),
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    SalesModule,
    CustomersModule,
    ProductsModule,
    CategoriesModule,
    SalesOrdersModule,
    SalesDocumentsModule,
    QuotesModule,
    ContactsModule,
    CrmActivitiesModule,
    VendorsModule,
    PurchaseOrdersModule,
    ExchangeSyncModule,
    ProspectsModule,
    DocumentationModule,
  ],
  controllers: [AppController, MaintenanceController],
  providers: [AppService],
})
export class AppModule {}
