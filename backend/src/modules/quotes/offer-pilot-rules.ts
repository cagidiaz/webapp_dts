export const OFFER_PROBABILITIES: Record<string, number> = {
  preliminar: 5, presentada: 20, evaluación: 35, negociación: 55,
  aprobación: 75, aceptada: 90, ganada: 100, perdida: 0,
};
const PHASE_ALIASES: Record<string, string> = {
  borrador: 'preliminar', enviada: 'presentada', 'en negociación': 'negociación',
  ganado: 'ganada', perdido: 'perdida', evaluacion: 'evaluación',
  negociacion: 'negociación', aprobacion: 'aprobación',
};

export function pilotPhase(value?: string | null): string | null {
  const phase = value?.toLowerCase().trim();
  if (!phase) return null;
  return Object.hasOwn(PHASE_ALIASES, phase) ? PHASE_ALIASES[phase] : phase;
}
