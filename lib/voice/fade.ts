/**
 * Curva de volumen de la voz durante la inducción (RF-14).
 * Volumen completo hasta `fadeStart` (fracción del guion) y luego baja
 * de forma exponencial hasta `floor`, para no despertar a la persona.
 */
export function voiceGain(progress: number, opts: { fadeStart?: number; floor?: number; base?: number } = {}): number {
  const { fadeStart = 0.7, floor = 0.08, base = 1 } = opts;
  const p = Math.min(1, Math.max(0, progress));
  if (p <= fadeStart) return base;
  const t = (p - fadeStart) / (1 - fadeStart);
  return floor + (base - floor) * Math.pow(1 - t, 2);
}

/** Multiplicador de pausas según la velocidad elegida y los comandos "más lento"/"más rápido". */
export function pauseMultiplier(speed: number): number {
  return Math.min(2, Math.max(0.5, 1 / speed));
}
