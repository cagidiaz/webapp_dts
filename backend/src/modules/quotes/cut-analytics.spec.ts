import {cutReports,compareCutRows,FOLLOWUP_CUT_RULES} from './cut-analytics';
const offer=(key='OF1',extra:any={})=>({entity_type:'OFFER',entity_key:key,source:'APP',phase:'aceptada',amount:'100.0000',probability:'90.00',payload:{customer_name:'Empresa',oferta_type:'proyecto',cierreprev_date:'2026-10-20',proxima_accion:'Llamar',fecha_proxima_accion:'2026-10-15'},...extra});
describe('Informes sobre fotografías congeladas',()=>{
 it('Aceptada sigue abierta, probabilidad 90% y vencimientos se fijan al día Madrid del corte',()=>{const r=cutReports([offer()],new Date('2026-10-14T23:30:00Z'));expect(r.day).toBe('2026-10-15');expect(r.summary).toMatchObject({open:1,openAmount:100,weighted:90});expect(r.actions[0].overdue).toBe(false);expect(r.reasons).toHaveLength(0);});
 it('separa desconocidos de ceros y suma importes con precisión decimal',()=>{const r=cutReports([offer('1',{amount:'0.1000'}),offer('2',{amount:'0.2000'}),offer('3',{amount:null})],new Date('2026-10-14'));expect(r.summary.openAmount).toBe(0.3);expect(r.summary.unknownAmount).toBe(1);expect(r.matrix[0].unknown).toBe(1);expect(r.quality[0].issues).toContain('importe');});
 it('agrupa cierres por motivo sin convertir aceptadas APP en ganadas',()=>{const r=cutReports([offer('1',{phase:'ganada',payload:{motivo_ganada:'Precio'}}),offer('2',{source:'BC',phase:'aceptada',payload:{}})],new Date('2026-10-14'));expect(r.summary.open).toBe(0);expect(r.reasons.map(r=>r.label)).toEqual(['Ganada · Precio','Ganada · Sin especificar']);});
 it('usa la fase CRM para los cortes nuevos y conserva los criterios históricos', () => {
  const rows = [offer('1', { source: 'BC', phase: 'aceptada' })];
  const date = new Date('2026-10-14');
  expect(cutReports(rows, date, 'piloto-v1').summary.open).toBe(0);
  expect(cutReports(rows, date, FOLLOWUP_CUT_RULES).summary.open).toBe(1);
 });
 it('deduplica clientes vinculados sin inventar tasa de conversión',()=>{const prospect={entity_type:'PROSPECT',source:'APP',phase:'Convertido',amount:null,probability:null,payload:{linked_client_id:'CL1'}};const r=cutReports([{...prospect,entity_key:'p1'},{...prospect,entity_key:'p2'}],new Date());expect(r.prospection).toMatchObject({converted:2,formalClients:1});});
 it('identifica cambios, entradas y ausencias por tipo e identidad estable',()=>{const before=[offer('1'),offer('2')],after=[offer('1',{phase:'ganada',amount:'120.0000'}),offer('3')];const r=compareCutRows(before,after);expect(r.movements[0]).toMatchObject({reference:'1',deltaAmount:20,fields:['phase','amount']});expect(r.movements[1].kind).toBe('No presente en corte/ámbito');expect(r.movements[2].kind).toBe('Entrada en corte/ámbito');});
 it('un importe desconocido no produce una variación cero inventada',()=>{expect(compareCutRows([offer('1',{amount:null})],[offer('1')]).movements[0].deltaAmount).toBeNull();});
 it('no cuenta como cambio la representación Decimal/JSON ni campos no comerciales',()=>{const before=offer(),after=offer('OF1',{amount:{toString:()=> '100'},payload:{...before.payload,updated_at:'nuevo'}});expect(compareCutRows([before],[after]).unchanged).toBe(1);});
});
