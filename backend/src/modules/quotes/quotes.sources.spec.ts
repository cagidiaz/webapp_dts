import { ConflictException, ForbiddenException } from '@nestjs/common';
import { QuotesService } from './quotes.service';

describe('Seguimiento de ofertas en Ventas y CRM', () => {
  let quote: any;
  let db: any;
  let followups: any;
  let service: QuotesService;

  beforeEach(() => {
    quote = {
      id: 'bc1', document_no: 'OF1', salesperson_code: 'JMO', customer_no: 'CL1',
      amount: 1000, document_date: new Date('2026-10-01'),
      estado_oferta: 'perdida', probabilidad_exito: 100, valor_oferta_ponderado: 1000,
      cierreprev_date: new Date('2026-12-01'), observaciones: 'Dato de BC',
      sales_quotes_crm: { estado_oferta: 'ganada', observaciones: 'Dato antiguo' },
      customer: { name: 'Empresa' }, sales_rep: { name: 'Vendedor' },
      offer_followup: {
        id: 'seguimiento', source: 'APP', version: 3, estado_oferta: 'en negociación',
        probabilidad_exito: 50, cierreprev_date: null, observaciones: '',
        contacto_id: 'CT-01', contact: { name: 'Contacto' },
      },
    };
    db = {
      sales_quotes: {
        findMany: jest.fn().mockImplementation(() => [structuredClone(quote)]),
        findFirst: jest.fn().mockImplementation(() => structuredClone(quote)),
      },
      crm_activities: { findMany: jest.fn().mockResolvedValue([]) },
    };
    followups = {
      scope: jest.fn().mockResolvedValue({ salesperson_code: 'JMO' }),
      save: jest.fn(),
    };
    service = new QuotesService(db, followups);
  });

  it('comparte fase y vacíos del CRM entre ficha, tabla, Kanban y KPI, conservando el importe actual de BC', async () => {
    for (const amount of [1000, 2000]) {
      quote.amount = amount;
      quote.id = 'bc-' + amount;
      const table = await service.getAll({}, 'vendedor');
      const kanban = await service.getAllCrm({}, 'vendedor');
      const detail = await service.getById(quote.id, 'vendedor');

      for (const row of [table.data[0], kanban[0], detail]) {
        expect(row).toMatchObject({
          estado_oferta: 'negociación', probabilidad_exito: 55, cierreprev_date: null,
          oferta_type: null, observaciones: '', followup_version: 3,
          valor_oferta_ponderado: amount * 0.55,
        });
      }
      expect(kanban[0].contacto_nombre).toBe('Contacto');
      expect(table.summary.totalWeightedValue).toBe(amount * 0.55);
    }

    for (const [query] of [...db.sales_quotes.findMany.mock.calls, ...db.sales_quotes.findFirst.mock.calls]) {
      expect(query.select.offer_followup).toBeDefined();
      expect(query.select).not.toHaveProperty('sales_quotes_crm');
      expect(query.select).not.toHaveProperty('estado_oferta');
      expect(query.select).not.toHaveProperty('valor_oferta_ponderado');
    }
  });

  it('filtra por fase efectiva, probabilidad y cierre antes de paginar y contar', async () => {
    const second = {
      ...quote, id: 'bc2', document_no: 'OF2', amount: 3000,
      offer_followup: { ...quote.offer_followup, estado_oferta: 'ganada', cierreprev_date: new Date('2026-12-01') },
    };
    db.sales_quotes.findMany.mockResolvedValueOnce([second, quote]).mockResolvedValueOnce([quote]);
    const result = await service.getAll({
      estadoOferta: 'negociación', probabilidadExito: '55', cierrePrevMonths: 'none', take: 1,
    }, 'vendedor');
    expect(result.total).toBe(1);
    expect(result.summary.totalAmount).toBe(1000);
    expect(result.data[0].document_no).toBe('OF1');
    expect(db.sales_quotes.findMany.mock.calls[1][0].where.AND[1]).toEqual({ id: { in: ['bc1'] } });
  });

  it('Aceptada permanece abierta al 90% y no aumenta ganadas', async () => {
    quote.offer_followup.estado_oferta = 'aceptada';
    quote.offer_followup.probabilidad_exito = 100;
    const table = await service.getAll({}, 'vendedor');
    const kanban = await service.getAllCrm({}, 'vendedor');
    expect(table.summary).toMatchObject({ wonCount: 0, pendingCount: 1, totalWeightedValue: 900 });
    expect(kanban[0]).toMatchObject({ estado_oferta: 'aceptada', probabilidad_exito: 90 });
  });

  it('una oferta sin ficha nueva conserva sus datos de origen y expone el seguimiento vacío', async () => {
    quote.offer_followup = null;
    for (const row of [await service.getById(quote.id, 'vendedor'), ...(await service.getAllCrm({}, 'vendedor'))]) {
      expect(row).toMatchObject({
        document_no: 'OF1', followup_source: null, followup_version: null,
        estado_oferta: null, probabilidad_exito: null, cierreprev_date: null, observaciones: null,
      });
    }
  });

  it('limita las ofertas de la ficha al contacto de seguimiento y a la cartera autenticada', async () => {
    await service.getAllCrm({ contactId: 'contacto', salespersonCode: 'OTRO' }, 'vendedor');
    expect(followups.scope).toHaveBeenCalledWith('vendedor', '/crm/contacts');
    expect(db.sales_quotes.findMany.mock.calls[0][0].where).toEqual({
      salesperson_code: 'JMO', offer_followup: { is: { contact: { id: 'contacto' } } },
    });
  });

  it('solo delega la edición al seguimiento nuevo, incluso cuando falta la fila importada', async () => {
    const change = { followup_version: 3, observaciones: 'Nota' };
    followups.save.mockRejectedValue(new ConflictException('Sin seguimiento'));
    await expect(service.updateCrm(quote.id, change)).rejects.toBeInstanceOf(ForbiddenException);
    expect(followups.save).not.toHaveBeenCalled();
    await expect(service.updateCrm(quote.id, change, 'vendedor')).rejects.toBeInstanceOf(ConflictException);
    expect(followups.save).toHaveBeenCalledWith('vendedor', quote.id, change);
    expect(db.sales_quotes.findFirst).not.toHaveBeenCalled();
  });
});
