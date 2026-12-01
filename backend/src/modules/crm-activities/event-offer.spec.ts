import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CrmActivitiesService } from './crm-activities.service';

describe('Vínculo de eventos con ofertas', () => {
  let db: any; let service: CrmActivitiesService;
  beforeEach(() => {
    db = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ is_active: true, code: 'ACI', roles: { name: 'VENTAS' } }) },
      customers: { findUnique: jest.fn().mockResolvedValue({ client_id: 'CL1' }), findFirst: jest.fn().mockResolvedValue({ client_id: 'CL1' }) },
      contacts: { findUnique: jest.fn().mockResolvedValue({ client_id: 'CL1' }), findFirst: jest.fn().mockResolvedValue({ id: 'contact' }) },
      sales_quotes: {
        findFirst: jest.fn().mockResolvedValue({ document_no: 'OF1', offer_followup: { estado_oferta: 'presentada' } }),
        findMany: jest.fn(),
      },
      crm_activities: { create: jest.fn(async ({ data }) => ({ ...data, id: 'event' })), findUnique: jest.fn(), update: jest.fn(async ({ data }) => ({ ...data, id: 'event' })) },
    };
    service = new CrmActivitiesService(db, { syncActivityToOutlook: jest.fn().mockResolvedValue(null) } as any, {} as any);
  });
  const input: any = { userId: 'u1', clientId: 'CL1', contactId: 'contact', type: 'CALL', title: 'Llamar', ofertaVinculada: 'OF1' };
  it('guarda una referencia de una oferta abierta de la empresa', async () => {
    await service.create(input);
    expect(db.crm_activities.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ oferta_vinculada: 'OF1' }) }));
  });
  it('rechaza una oferta de otra empresa o una oferta cerrada', async () => {
    db.sales_quotes.findFirst.mockResolvedValueOnce(null);
    await expect(service.create(input)).rejects.toBeInstanceOf(BadRequestException);
    db.sales_quotes.findFirst.mockResolvedValueOnce({ document_no: 'OF1', offer_followup: { estado_oferta: 'ganada' } });
    await expect(service.create(input)).rejects.toBeInstanceOf(BadRequestException);
    expect(db.crm_activities.create).not.toHaveBeenCalled();
  });
  it('lista la fase del CRM y conserva las ofertas sin fase, sin consultar el seguimiento antiguo', async () => {
    db.sales_quotes.findMany.mockResolvedValue([
      { document_no: 'OF4', offer_followup: { estado_oferta: 'enviada' } },
      { document_no: 'OF3', offer_followup: { estado_oferta: 'perdido' } },
      { document_no: 'OF2', offer_followup: { estado_oferta: null } },
      { document_no: 'OF1', offer_followup: null },
    ]);
    await expect(service.eventOffers('u1', 'CL1')).resolves.toEqual([
      { document_no: 'OF4', estado_oferta: 'presentada' },
      { document_no: 'OF2', estado_oferta: null },
      { document_no: 'OF1', estado_oferta: null },
    ]);
    expect(db.customers.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { client_id: 'CL1', salesperson_code: 'ACI' } }));
    expect(db.sales_quotes.findMany).toHaveBeenCalledWith({
      where: { customer_no: 'CL1' },
      select: { document_no: true, offer_followup: { select: { estado_oferta: true } } },
      orderBy: { document_no: 'desc' },
    });
  });
  it('requiere contacto y no permite vincular un correo mediante este campo', async () => {
    await expect(service.create({ ...input, contactId: undefined })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create({ ...input, type: 'EMAIL' })).rejects.toBeInstanceOf(BadRequestException);
  });
  it('impide cambiar el vínculo de un evento de otro usuario', async () => {
    db.crm_activities.findUnique.mockResolvedValue({ id: 'e', created_by: 'otro', client_id: 'CL1', contact_id: 'contact', type: 'CALL', oferta_vinculada: null });
    await expect(service.update('e', { ofertaVinculada: 'OF1' }, 'u1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.crm_activities.update).not.toHaveBeenCalled();
  });
  it('comprueba la fase al cambiar el vínculo y conserva una oferta ya vinculada que se ha cerrado', async () => {
    db.crm_activities.findUnique.mockResolvedValue({ id: 'e', created_by: 'u1', client_id: 'CL1', contact_id: 'contact', type: 'CALL', oferta_vinculada: 'OF2' });
    db.sales_quotes.findFirst.mockResolvedValueOnce({ document_no: 'OF1', offer_followup: { estado_oferta: 'cancelada' } });
    await expect(service.update('e', { ofertaVinculada: 'OF1' }, 'u1')).rejects.toBeInstanceOf(BadRequestException);
    db.sales_quotes.findFirst.mockClear();
    await expect(service.update('e', { ofertaVinculada: 'OF2', title: 'Seguimiento' }, 'u1')).resolves.toMatchObject({ oferta_vinculada: 'OF2' });
    expect(db.sales_quotes.findFirst).not.toHaveBeenCalled();
  });
});
