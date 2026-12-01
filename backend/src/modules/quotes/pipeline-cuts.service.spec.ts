import { ForbiddenException } from '@nestjs/common';
import { PipelineCutsService, csvCell } from './pipeline-cuts.service';
import { lastWeeklyCut } from './cut-schedule';
describe('Cortes semanales Europe/Madrid',()=>{
 it.each([
  ['2026-07-10T16:00:00Z','2026-07-10T16:00:00Z'],
  ['2026-01-09T17:00:00Z','2026-01-09T17:00:00Z'],
  ['2026-07-10T15:59:00Z','2026-07-03T16:00:00Z'],
  ['2026-10-26T08:00:00Z','2026-10-23T16:00:00Z'],
  ['2026-03-30T08:00:00Z','2026-03-27T17:00:00Z'],
 ])('%s corresponde al viernes %s',(now,due)=>expect(lastWeeklyCut(new Date(now)).toISOString()).toBe(new Date(due).toISOString()));
});
describe('Captura y permisos de cortes',()=>{
 let db:any,service:PipelineCutsService,role:string,enabled:boolean,automatic:boolean;
 const run={id:'cut',status:'PENDING',attempts:0,reason:'Inicio del piloto',supersedes_id:null};
 beforeEach(()=>{
  role='ADMIN';enabled=true;automatic=true;
  const profile=()=>({id:'viewer',is_active:true,role_id:'role',code:'ACI',roles:{name:role}});
  db={profiles:{findUnique:jest.fn().mockImplementation(()=>profile())},role_modules:{findMany:jest.fn().mockResolvedValue(['/crm','/crm/pipeline'].map(route_path=>({can_view:true,module:{route_path}})))},
   crm_pipeline_cuts:{findFirst:jest.fn().mockResolvedValue({...run,captured_at:new Date('2026-07-01')}),findMany:jest.fn().mockResolvedValue([{...run,row_count:999,reason:'Privado',request_key:'clave'}]),findUnique:jest.fn().mockImplementation(({where}:any)=>where.request_key?null:{...run,attempts:1}),findUniqueOrThrow:jest.fn().mockResolvedValue(run),create:jest.fn().mockResolvedValue(run),updateMany:jest.fn().mockResolvedValue({count:1}),update:jest.fn()},
   crm_offer_followups:{findMany:jest.fn().mockResolvedValue([{document_no:'OF1',source:'APP',estado_oferta:'aceptada',probabilidad_exito:100,version:2,cierreprev_date:null}])},
   crm_activities:{findMany:jest.fn().mockResolvedValue([])},
   sales_quotes:{findMany:jest.fn().mockResolvedValue([{document_no:'OF1',amount:1200,salesperson_code:'ACI',estado_oferta:'ganada',cierreprev_date:new Date('2026-08-01'),customer:{name:'Empresa'}}])},
   crm_prospects:{findMany:jest.fn().mockResolvedValue([{id:'p1',owner_id:'viewer',company_name:'Prospecto',phase:1,archived_at:new Date('2026-06-01'),converted_at:null}])},
   crm_pipeline_cut_rows:{createMany:jest.fn(),count:jest.fn().mockResolvedValue(2),findMany:jest.fn().mockResolvedValue([])},crm_pipeline_cut_events:{create:jest.fn()},
   $transaction:jest.fn(),$queryRaw:jest.fn().mockResolvedValue([{instant:new Date('2026-07-10T16:00:01Z')}])};
  db.$transaction.mockImplementation(callback=>callback(db));
  service=new PipelineCutsService(db,{get:(key:string)=>key==='CRM_PROSPECTS_PILOT_ENABLED'?String(enabled):key==='CRM_CUTS_AUTOMATION_ENABLED'?String(automatic):undefined} as any);
 });
 it('consulta por permisos sin activar automatización ni depender de piloto',async()=>{enabled=false;automatic=false;expect((await service.access('viewer')).enabled).toBe(true);await service.tick();expect(db.crm_pipeline_cuts.create).not.toHaveBeenCalled();});
 it('respeta revocación de permisos',async()=>{db.role_modules.findMany.mockResolvedValue([]);await expect(service.list('viewer')).rejects.toBeInstanceOf(ForbiddenException);});
 it.each(['TESTER','VENTAS','OPERACIONES'])('rol %s no puede generar cortes manuales',async(value)=>{role=value;await expect(service.manual('viewer',{request_id:'request',reason:'Inicio'})).rejects.toBeInstanceOf(ForbiddenException);expect(db.crm_pipeline_cuts.create).not.toHaveBeenCalled();});
 it('Admin y Dirección pueden iniciar captura idempotente',async()=>{for(const value of ['ADMIN','DIRECCION']){role=value;await service.manual('viewer',{request_id:'request',reason:'Inicio del piloto'});}expect(db.crm_pipeline_cuts.create.mock.calls.map((c:any)=>c[0].data.request_key)).toEqual(['manual:viewer:request','manual:viewer:request']);});
 it('reutilizar un corte publicado no intenta actualizar su cabecera inmutable',async()=>{db.crm_pipeline_cuts.findUnique.mockResolvedValue({...run,status:'PUBLISHED'});await service.manual('viewer',{request_id:'request',reason:'Inicio del piloto'});expect(db.crm_pipeline_cuts.create).not.toHaveBeenCalled();expect(db.crm_pipeline_cuts.updateMany).not.toHaveBeenCalled();});
 it('comerciales consultan solo filas propias y no reciben recuentos globales',async()=>{role='VENTAS';const list=await service.list('viewer');expect(list[0].row_count).toBeUndefined();expect(list[0].reason).toBeUndefined();expect(JSON.stringify(db.crm_pipeline_cuts.findMany.mock.calls[0][0].where)).toContain('viewer');await service.detail('viewer','cut');expect(db.crm_pipeline_cut_rows.findMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({cut_id:'cut',OR:expect.arrayContaining([{owner_id:'viewer'}])})}));});
 it('congela fuente efectiva, probabilidad, nulos y prospectos archivados',async()=>{await service.capture('cut');const rows=db.crm_pipeline_cut_rows.createMany.mock.calls[0][0].data;expect(rows[0]).toMatchObject({entity_key:'OF1',source:'APP',phase:'aceptada',amount:1200,probability:90});expect(rows[0].payload.cierreprev_date).toBeNull();expect(rows[1]).toMatchObject({entity_type:'PROSPECT',phase:'Archivado'});expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function),expect.objectContaining({isolationLevel:'RepeatableRead'}));expect(db.crm_pipeline_cuts.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:'PUBLISHED',row_count:2})}));});
 it('recuento incorrecto produce fallo sin publicación',async()=>{db.crm_pipeline_cut_rows.count.mockResolvedValue(1);await service.capture('cut');expect(db.crm_pipeline_cuts.update).not.toHaveBeenCalled();expect(db.crm_pipeline_cuts.updateMany).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:'FAILED'})}));});
 it('congela el seguimiento nuevo y la próxima acción sin consultar columnas antiguas de la oferta', async () => {
  const due = new Date('2026-07-15');
  db.crm_activities.findMany.mockResolvedValue([{ oferta_vinculada: 'OF1', title: 'Llamar', due_date: due }]);
  await service.capture('cut');
  const [{ data: [offer] }] = db.crm_pipeline_cut_rows.createMany.mock.calls[0];
  expect(offer.payload).toMatchObject({ estado_oferta: 'aceptada', cierreprev_date: null, proxima_accion: 'Llamar', fecha_proxima_accion: due.toISOString() });
  const { select } = db.sales_quotes.findMany.mock.calls[0][0];
  expect(select).not.toHaveProperty('sales_quotes_crm');
  expect(select).not.toHaveProperty('estado_oferta');
  expect(select).not.toHaveProperty('cierreprev_date');
  expect(db.crm_pipeline_cuts.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ rules_version: 'crm-followups-v2' }) }));
 });
 it('identifica la falta de seguimiento sin recuperar la fase ni la fecha antigua', async () => {
  db.crm_offer_followups.findMany.mockResolvedValue([]);
  await service.capture('cut');
  const [{ data: [offer] }] = db.crm_pipeline_cut_rows.createMany.mock.calls[0];
  expect(offer).toMatchObject({ phase: null, probability: null, amount: 1200, payload: { cierreprev_date: null, missing_fields: ['seguimiento CRM'] } });
 });
 it('una oferta APP ausente en BC queda congelada sin inventar importe',async()=>{db.sales_quotes.findMany.mockResolvedValue([]);await service.capture('cut');const rows=db.crm_pipeline_cut_rows.createMany.mock.calls[0][0].data;expect(rows[0]).toMatchObject({entity_key:'OF1',amount:null,source:'APP',payload:{missing_bc:true}});});
 it('una ejecución abandonada tras tres intentos queda fallida sin recaptura',async()=>{db.crm_pipeline_cuts.updateMany.mockResolvedValue({count:0});db.crm_pipeline_cuts.findUnique.mockResolvedValue({status:'RUNNING',attempts:3,lease_until:new Date('2020-01-01')});await service.capture('cut');expect(db.sales_quotes.findMany).not.toHaveBeenCalled();expect(db.crm_pipeline_cuts.updateMany).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:'FAILED'})}));});
 it('la solicitud ya publicada o bloqueada no se vuelve a capturar',async()=>{db.crm_pipeline_cuts.updateMany.mockResolvedValue({count:0});await service.capture('cut');expect(db.sales_quotes.findMany).not.toHaveBeenCalled();expect(db.$transaction).not.toHaveBeenCalled();expect(db.crm_pipeline_cuts.updateMany).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({status:{not:'PUBLISHED'},attempts:{lt:3}})}));});
 it('no reconstruye cortes anteriores al inicio del piloto',async()=>{db.crm_pipeline_cuts.findFirst.mockResolvedValue(null);await service.tick(new Date('2026-07-10T16:01:00Z'));expect(db.crm_pipeline_cuts.create).not.toHaveBeenCalled();});
 it('reutiliza la clave semanal tras un reinicio y registra la hora prevista',async()=>{jest.spyOn(service,'capture').mockResolvedValue();await service.tick(new Date('2026-07-10T18:00:00Z'));await service.tick(new Date('2026-07-11T18:00:00Z'));expect(db.crm_pipeline_cuts.create.mock.calls.map((c:any)=>c[0].data.request_key)).toEqual(['weekly:2026-07-10T16:00:00.000Z','weekly:2026-07-10T16:00:00.000Z']);});
 it('protege CSV frente a fórmulas y escapa comillas',()=>{expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');expect(csvCell('Empresa; prueba')).toBe('"Empresa; prueba"');});
 it('comparar verifica el acceso de ambos cortes y rechaza una revocación intermedia',async()=>{role='VENTAS';const granted=['/crm','/crm/pipeline'].map(route_path=>({can_view:true,module:{route_path}}));db.role_modules.findMany.mockResolvedValueOnce(granted).mockResolvedValueOnce([]);await expect(service.compare('viewer','after','before')).rejects.toBeInstanceOf(ForbiddenException);});
 it('rechaza comparar el mismo corte, invertir fechas o mezclar reglas',async()=>{await expect(service.compare('viewer','same','same')).rejects.toThrow('distintos');const detail=jest.spyOn(service,'detail');detail.mockResolvedValueOnce({cut:{captured_at:new Date('2026-10-15'),rules_version:'v1'},rows:[],total:0} as any).mockResolvedValueOnce({cut:{captured_at:new Date('2026-10-14'),rules_version:'v1'},rows:[],total:0} as any);await expect(service.compare('viewer','after','before')).rejects.toThrow('anterior');detail.mockResolvedValueOnce({cut:{captured_at:new Date('2026-10-14'),rules_version:'v1'},rows:[],total:0} as any).mockResolvedValueOnce({cut:{captured_at:new Date('2026-10-15'),rules_version:'v2'},rows:[],total:0} as any);await expect(service.compare('viewer','after','before')).rejects.toThrow('reglas diferentes');});
});
