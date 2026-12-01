import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { OFFER_PROBABILITIES, pilotPhase } from './offer-pilot-rules';

export const offerDocumentSelect = {
  id: true,
  document_type: true,
  document_no: true,
  customer_no: true,
  amount: true,
  salesperson_code: true,
  cerrado: true,
  catproducto_code: true,
  document_date: true,
  external_doc_no: true,
  pedido_confirmado: true,
  your_reference: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.sales_quotesSelect;

export const offerFollowupSummarySelect = {
  estado_oferta: true,
  probabilidad_exito: true,
  oferta_type: true,
  cierreprev_date: true,
  confirmacion_date: true,
  motivo_ganada: true,
  motivo_perdida: true,
} satisfies Prisma.crm_offer_followupsSelect;

export const offerFollowupSelect = {
  ...offerFollowupSummarySelect,
  id: true,
  source: true,
  version: true,
  observaciones: true,
  contacto_id: true,
} satisfies Prisma.crm_offer_followupsSelect;

export const offerBuyerSelect = { name: true, email: true, phone_no: true, mobile_no: true } satisfies Prisma.contactsSelect;

export function offerBuyerDisplay(contact: Prisma.contactsGetPayload<{ select: typeof offerBuyerSelect }> | null | undefined) {
  return {
    contacto_nombre: contact?.name ?? null,
    contacto_email: contact?.email ?? null,
    contacto_telefono: contact?.phone_no || contact?.mobile_no || null,
  };
}

type FollowupSummary = Prisma.crm_offer_followupsGetPayload<{ select: typeof offerFollowupSummarySelect }>;
type FollowupDetail = Prisma.crm_offer_followupsGetPayload<{ select: typeof offerFollowupSelect }>;

const usableDate = (value: Date | null | undefined) => value && value.getUTCFullYear() > 1 ? value : null;

export function offerFollowupSummary(followup: FollowupSummary | null) {
  const estado_oferta = pilotPhase(followup?.estado_oferta);
  const phaseProbability = estado_oferta && Object.hasOwn(OFFER_PROBABILITIES, estado_oferta)
    ? OFFER_PROBABILITIES[estado_oferta] : undefined;
  const prob = followup?.probabilidad_exito;
  const motivo = followup?.motivo_perdida;
  return {
    estado_oferta,
    probabilidad_exito: phaseProbability ?? (prob == null ? null : Number(prob)),
    oferta_type: followup?.oferta_type?.trim().toLowerCase() || null,
    cierreprev_date: usableDate(followup?.cierreprev_date),
    confirmacion_date: usableDate(followup?.confirmacion_date),
    motivo_ganada: followup?.motivo_ganada ?? null,
    motivo_perdida: motivo && /no se hace por falta de financiaci[oó]n/i.test(motivo) ? 'Falta de financiación' : motivo ?? null,
  };
}

export function offerFollowupDetail(followup: FollowupDetail | null) {
  return {
    ...offerFollowupSummary(followup),
    crm_id: followup?.id ?? null,
    followup_source: followup?.source ?? null,
    followup_version: followup?.version ?? null,
    observaciones: followup?.observaciones ?? null,
    contacto_id: followup?.contacto_id ?? null,
  };
}

export const isWonOffer = (phase: string | null) => phase === 'ganada';
export const isLostOffer = (phase: string | null) => phase === 'perdida' || phase === 'cancelada' || phase === 'rechazada';

export function weightedOfferValue(amount: Prisma.Decimal | number | null, probability: number | null) {
  return probability === null ? null : Number(amount ?? 0) * probability / 100;
}

export async function nextOfferEvents(db: Pick<PrismaService, 'crm_activities'>, documentNumbers?: string[]) {
  const next = new Map<string, { title: string; due_date: Date | null }>();
  if (documentNumbers?.length === 0) return next;
  const events = await db.crm_activities.findMany({
    where: {
      oferta_vinculada: documentNumbers ? { in: documentNumbers } : { not: null },
      type: { not: 'EMAIL' },
      is_completed: false,
      due_date: { not: null },
    },
    select: { oferta_vinculada: true, title: true, due_date: true },
    orderBy: [{ due_date: 'asc' }, { time_scheduled: 'asc' }, { id: 'asc' }],
  });
  for (const event of events) {
    if (event.oferta_vinculada && !next.has(event.oferta_vinculada)) next.set(event.oferta_vinculada, event);
  }
  return next;
}
