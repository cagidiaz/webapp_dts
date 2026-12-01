import { ConfigService } from '@nestjs/config';
import { ExchangeSyncService } from './exchange-sync.service';
import { MicrosoftGraphService } from './microsoft-graph.service';
import { CrmActivitiesService } from '../crm-activities/crm-activities.service';

describe('Conclusiones y categoría verde del calendario', () => {
  function fixture() {
    let row: any = { id: 'activity', created_by: 'user', type: 'EVENT', title: 'Visita', due_date: new Date('2026-10-21'), time_scheduled: '10:00', exchange_item_id: 'event', is_completed: false, conclusions: null, exchange_sync_status: 'synced' };
    const db: any = {
      crm_activities: {
        findUnique: jest.fn(async () => ({ ...row })), findFirst: jest.fn(async () => ({ ...row })), findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(async ({ data }) => { row = { ...row, ...data }; return { ...row }; }),
      },
      user_exchange_accounts: { findUnique: jest.fn().mockResolvedValue({ calendar_sync_enabled: true, mail_sync_enabled: false }), update: jest.fn() },
    };
    const graph: any = { updateCalendarEvent: jest.fn().mockResolvedValue({ id: 'event', changeKey: 'v2' }), updateCalendarCategoryOnly: jest.fn().mockResolvedValue(undefined), createCalendarEvent: jest.fn(), getCalendarEventsDelta: jest.fn().mockResolvedValue({ events: [] }) };
    const sync = new ExchangeSyncService(db, graph, { importRemote: jest.fn().mockResolvedValue(false) } as any, {} as any);
    return { db, graph, sync, read: () => row, set: (data: any) => { row = { ...row, ...data }; } };
  }

  it('guarda conclusiones, deja envío pendiente y exporta completado con categoría verde', async () => {
    const { db, graph, sync, read } = fixture();
    const service = new CrmActivitiesService(db, sync, {} as any);
    const updated = await service.update('activity', { conclusions: 'Propuesta aceptada' });
    expect(updated).toMatchObject({ is_completed: true, exchange_sync_status: 'pending' });
    // Esperar a que termine el envío iniciado por el guardado.
    await sync.syncActivityToOutlook('activity');
    for (let i = 0; i < 20 && read().exchange_sync_status !== 'synced'; i++) await Promise.resolve();
    expect(graph.updateCalendarEvent).toHaveBeenCalledWith('user', 'event', expect.objectContaining({ categories: ['dTS CRM - Completado'], description: expect.stringContaining('Propuesta aceptada') }));
  });

  it.each([{ conclusions: 'Acuerdo privado' }, { isCompleted: true }, { isCompleted: false }])('guarda el cierre y cambia solo el color de la visita: %o', async payload => {
    const { db, graph, sync, set, read } = fixture();
    set({ type: 'VISITA', is_completed: payload.isCompleted === false, conclusions: null });
    const service = new CrmActivitiesService(db, sync, {} as any);
    await service.update('activity', payload);
    for (let i = 0; i < 20 && !graph.updateCalendarCategoryOnly.mock.calls.length; i++) await Promise.resolve();
    expect(read().exchange_sync_status).toBe('synced');
    expect(graph.updateCalendarCategoryOnly).toHaveBeenCalledWith('user', 'event', payload.isCompleted !== false);
    expect(graph.updateCalendarEvent).not.toHaveBeenCalled();
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });

  it.each([{ conclusions: 'Acuerdo privado' }, { isCompleted: true }, { isCompleted: false }])('guarda el cierre de Teams exclusivamente en el CRM: %o', async payload => {
    const { db, graph, sync, set, read } = fixture();
    set({ type: 'VIDEOLLAMADA', location: null, is_completed: payload.isCompleted === false });
    graph.getCalendarEventsDelta.mockResolvedValue({ events: [{ id: 'event', categories: ['dTS CRM'], attendees: [
      { emailAddress: { address: 'aceptado@example.test' }, status: { response: 'accepted' } },
      { emailAddress: { address: 'pendiente@example.test' }, status: { response: 'notResponded' } },
      { emailAddress: { address: 'rechazado@example.test' }, status: { response: 'declined' } },
    ] }] });
    await new CrmActivitiesService(db, sync, {} as any).update('activity', { ...payload, location: 'sala Teams' });
    expect(read()).toMatchObject({ is_completed: payload.isCompleted !== false, exchange_sync_status: 'synced' });
    expect(graph.getCalendarEventsDelta).not.toHaveBeenCalled();
    await sync.syncOutlookToCrm('user');
    expect(read().exchange_sync_status).toBe('synced');
    expect(graph.updateCalendarCategoryOnly).not.toHaveBeenCalled();
    expect(graph.updateCalendarEvent).not.toHaveBeenCalled();
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });

  it('envía a Graph exclusivamente la categoría y conserva las categorías personales', async () => {
    const originalFetch = global.fetch;
    try {
      const service = new MicrosoftGraphService(new ConfigService({}), {} as any);
      jest.spyOn(service, 'getValidAccessToken').mockResolvedValue('test');
      jest.spyOn(service, 'ensureDtsCategory').mockResolvedValue();
      const request = jest.fn().mockResolvedValueOnce(new Response(JSON.stringify({ categories: ['Personal', 'dTS CRM'] }))).mockResolvedValueOnce(new Response(null, { status: 204 }));
      global.fetch = request;
      await service.updateCalendarCategoryOnly('user', 'event', true);
      expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ categories: ['Personal', 'dTS CRM - Completado'] });
      expect(request.mock.calls[1][1].method).toBe('PATCH');
    } finally { global.fetch = originalFetch; }
  });

  it.each(['VISITA', 'VIDEOLLAMADA'])('impide editar la convocatoria y cerrar %s en la misma operación', async type => {
    const { db, graph, sync, set } = fixture();
    set({ type });
    await expect(new CrmActivitiesService(db, sync, {} as any).update('activity', { title: 'Nueva convocatoria', conclusions: 'Privado' })).rejects.toThrow('operaciones separadas');
    expect(db.crm_activities.update).not.toHaveBeenCalled();
    expect(graph.updateCalendarEvent).not.toHaveBeenCalled();
  });

  it.each(['VISITA', 'VIDEOLLAMADA'])('sincroniza un cambio deliberado de la convocatoria de %s', async type => {
    const { db, graph, sync, set } = fixture();
    set({ type });
    await new CrmActivitiesService(db, sync, {} as any).update('activity', { title: 'Nueva convocatoria' });
    await sync.syncActivityToOutlook('activity');
    expect(graph.updateCalendarEvent).toHaveBeenCalled();
  });

  it('relee y exporta el último cambio si se guardan conclusiones durante otro envío', async () => {
    const { sync, graph, set } = fixture();
    let release!: (value: any) => void;
    let started!: () => void;
    const ready = new Promise<void>(resolve => { started = resolve; });
    graph.updateCalendarEvent.mockImplementationOnce(() => { started(); return new Promise(resolve => { release = resolve; }); });
    const first = sync.syncActivityToOutlook('activity');
    await ready;
    set({ is_completed: true, conclusions: 'Últimas conclusiones', exchange_sync_status: 'pending' });
    await sync.syncActivityToOutlook('activity');
    release({ id: 'event', changeKey: 'v1' });
    await first;
    expect(graph.updateCalendarEvent).toHaveBeenCalledTimes(2);
    expect(graph.updateCalendarEvent.mock.calls[1][2]).toMatchObject({ categories: ['dTS CRM - Completado'], description: expect.stringContaining('Últimas conclusiones') });
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });

  it.each([null, new Error('HTTP 403')])('conserva un fallo sin marcar sincronizado (resultado %s)', async result => {
    const { sync, graph, read } = fixture();
    if (result instanceof Error) graph.updateCalendarEvent.mockRejectedValue(result);
    else graph.updateCalendarEvent.mockResolvedValue(result);
    await sync.syncActivityToOutlook('activity');
    expect(read().exchange_sync_status).toBe('failed');
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });

  it('una lectura del calendario detecta categoría antigua sin sobrescribir las conclusiones', async () => {
    const { sync, graph, read, set } = fixture();
    set({ is_completed: true, conclusions: 'Finalizada' });
    graph.getCalendarEventsDelta.mockResolvedValue({ events: [{ id: 'event', subject: '[dTS CRM] Visita', categories: ['dTS CRM'] }] });
    await sync.syncOutlookToCrm('user');
    expect(read()).toMatchObject({ conclusions: 'Finalizada', is_completed: true, exchange_sync_status: 'out_of_sync' });
    expect(graph.updateCalendarEvent).not.toHaveBeenCalled();
  });

  it.each(['VISITA', 'VIDEOLLAMADA'])('conserva la descripción interna de %s al importar la convocatoria pública', async type => {
    const { sync, db, graph, read, set } = fixture();
    set({ type, description: 'Notas internas privadas', conclusions: 'Conclusiones privadas' });
    graph.getCalendarEventsDelta.mockResolvedValue({ events: [{ id: 'event', subject: 'Visita a Cliente — Reunión', bodyPreview: 'Dirección: Calle Mayor 1', categories: ['dTS CRM - Completado'], start: { dateTime: '2026-10-22T12:30:00' }, location: { displayName: 'Calle Mayor 1' } }] });
    await sync.syncOutlookToCrm('user');
    expect(read()).toMatchObject({ description: 'Notas internas privadas', conclusions: 'Conclusiones privadas', time_scheduled: '12:30', location: 'Calle Mayor 1' });
    expect(db.crm_activities.update.mock.calls[0][0].data).not.toHaveProperty('description');
  });

  it('mantiene la sincronización de descripción en actividades que no son convocatorias públicas', async () => {
    const { sync, graph, read, set } = fixture();
    set({ type: 'CALL', description: 'Anterior' });
    graph.getCalendarEventsDelta.mockResolvedValue({ events: [{ id: 'event', bodyPreview: 'Nueva descripción', categories: ['dTS CRM'] }] });
    await sync.syncOutlookToCrm('user');
    expect(read().description).toBe('Nueva descripción');
  });

  it('reintenta cambios pendientes de eventos vinculados sin crear otra convocatoria', async () => {
    const { sync, db, graph, read, set } = fixture();
    set({ is_completed: true, conclusions: 'Finalizada', exchange_sync_status: 'failed' });
    db.crm_activities.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'activity' }]);
    graph.getCalendarEventsDelta.mockResolvedValue({ events: [{ id: 'event', categories: ['dTS CRM'] }] });
    await sync.syncOutlookToCrm('user');
    expect(read().exchange_sync_status).toBe('synced');
    expect(graph.updateCalendarEvent).toHaveBeenCalledTimes(1);
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });

  it('no exporta correos como eventos', async () => {
    const { sync, graph, set } = fixture();
    set({ type: 'EMAIL', is_completed: true });
    await sync.syncActivityToOutlook('activity');
    expect(graph.updateCalendarEvent).not.toHaveBeenCalled();
    expect(graph.createCalendarEvent).not.toHaveBeenCalled();
  });
});

describe('Errores Graph de categorías y actualización', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });
  function graph() {
    const service = new MicrosoftGraphService(new ConfigService({}), {} as any);
    jest.spyOn(service, 'getValidAccessToken').mockResolvedValue('test-token');
    return service;
  }
  it('no vuelve a escribir el evento de visita si ya tiene la categoría correcta', async () => {
    const service = graph();
    jest.spyOn(service, 'ensureDtsCategory').mockResolvedValue();
    const request = jest.fn().mockResolvedValue(new Response(JSON.stringify({ categories: ['Personal', 'dTS CRM - Completado'] })));
    global.fetch = request;
    await service.updateCalendarCategoryOnly('user', 'event', true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1].method).toBeUndefined();
  });
  it.each([403, 429, 503])('propaga HTTP %s al actualizar evento', async status => {
    const service = graph();
    jest.spyOn(service, 'ensureDtsCategory').mockResolvedValue();
    global.fetch = jest.fn().mockResolvedValue(new Response('{}', { status }));
    await expect(service.updateCalendarEvent('user', 'event', { categories: ['dTS CRM - Completado'] })).rejects.toThrow(`HTTP ${status}`);
  });
  it('no oculta permisos denegados para consultar categorías', async () => {
    const service = graph();
    global.fetch = jest.fn().mockResolvedValue(new Response('{}', { status: 403 }));
    await expect(service.ensureDtsCategories('user')).rejects.toThrow('HTTP 403');
  });
  it.each(['create', 'patch'])('detecta rechazo al escribir la categoría (%s)', async action => {
    const service = graph();
    const value = action === 'patch' ? [{ id: 'one', displayName: 'dTS CRM', color: 'preset0' }] : [];
    global.fetch = jest.fn().mockResolvedValueOnce(new Response(JSON.stringify({ value }))).mockResolvedValueOnce(new Response('{}', { status: 403 }));
    await expect(service.ensureDtsCategories('user')).rejects.toThrow('HTTP 403');
  });
});
