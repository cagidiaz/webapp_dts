import { pilotPhase, OFFER_PROBABILITIES } from './offer-pilot-rules';

export const BC_FIELDS = ['estado_oferta', 'probabilidad_exito', 'oferta_type', 'cierreprev_date', 'confirmacion_date', 'motivo_ganada', 'motivo_perdida', 'observaciones'] as const;
export const LOCAL_FIELDS = [...BC_FIELDS, 'contacto_id', 'proxima_accion', 'fecha_proxima_accion'] as const;
const CONTACT_DISPLAY_FIELDS = ['contacto_nombre', 'contacto_email', 'contacto_telefono'] as const;
const READ_FIELDS = [...LOCAL_FIELDS, ...CONTACT_DISPLAY_FIELDS];
/** Resolución de fuentes de los consumidores pendientes de migrar. */
export class OfferSourceContext {
  readonly records: Map<string, any>;
  readonly nextEvents: Map<string, any>;
  constructor(rows: any[], events: any[] = []) { this.nextEvents = new Map(); for (const event of events) if (event.oferta_vinculada && !this.nextEvents.has(event.oferta_vinculada)) this.nextEvents.set(event.oferta_vinculada, event); this.records = new Map(rows.filter(row => row.source !== 'BC').map(row => {
    const phase = pilotPhase(row.estado_oferta);
    return [row.document_no, { ...row, estado_oferta: phase, probabilidad_exito: phase && OFFER_PROBABILITIES[phase] !== undefined ? OFFER_PROBABILITIES[phase] : row.probabilidad_exito }];
  })); }
  overlay(quote: any) {
    const local = this.records.get(quote.document_no);
    const fields = local ? Object.fromEntries(READ_FIELDS.map(field => [field, local[field] ?? null])) : Object.fromEntries(BC_FIELDS.map(field => [field, quote[field] ?? null]));
    // Duplicar el valor efectivo en ambas entradas evita que los OR antiguos recuperen valores BC vacíos.
    const next = this.nextEvents.get(quote.document_no);
    const nextFields = { proxima_accion: next?.title || null, fecha_proxima_accion: next?.due_date || null };
    return { ...quote, ...fields, ...nextFields, followup_source: local ? 'APP' : 'BC', followup_version: local?.version || null,
      followup_owner_id: null,
      sales_quotes_crm: { ...(quote.sales_quotes_crm || {}), ...fields, ...nextFields, ...(local ? { id: local.id, activities: local.activities || [] } : {}) },
    };
  }
}

