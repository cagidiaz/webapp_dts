import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { PrismaService } from './prisma/prisma.service';
import { MaintenanceController } from './maintenance.controller';

const mockProfile = jest.fn();
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ single: mockProfile }) }) }),
  }),
}));

describe('Mantenimiento', () => {
  let app: INestApplication;
  const query = jest.fn();
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MaintenanceController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: query } }],
    }).overrideGuard(JwtAuthGuard).useValue({
      canActivate(context: import('@nestjs/common').ExecutionContext) {
        context.switchToHttp().getRequest().user = { userId: 'test' };
        return true;
      },
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  afterAll(async () => { await app.close(); });
  beforeEach(() => {
    query.mockReset();
    mockProfile.mockResolvedValue({ data: { roles: { name: 'ADMIN' } } });
  });
  it('empieza desactivado sin configuración', async () => {
    query.mockResolvedValue([]);
    await request(app.getHttpServer()).get('/maintenance').expect(200, { enabled: false });
  });
  it.each(['DIRECCION', 'VENTAS', 'INVITADO'])('deniega cambios a %s', async name => {
    mockProfile.mockResolvedValue({ data: { roles: { name } } });
    await request(app.getHttpServer()).put('/maintenance').send({ enabled: true }).expect(403);
    expect(query).not.toHaveBeenCalled();
  });
  it.each([true, false])('ADMIN puede guardar %s', async enabled => {
    query.mockResolvedValue([{ enabled }]);
    await request(app.getHttpServer()).put('/maintenance').send({ enabled }).expect(200, { enabled });
    expect(query).toHaveBeenCalledWith(expect.anything(), expect.any(String), enabled, 'test');
  });
  it('rechaza valores de texto', async () => {
    await request(app.getHttpServer()).put('/maintenance').send({ enabled: 'false' }).expect(400);
    expect(query).not.toHaveBeenCalled();
  });
});
