/**
 * Modo WBTB (RF-26, RF-27, BIE-05).
 */

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Hora de despertar WBTB = hora de dormir + N horas (por defecto 5, entre 4 y 6). */
export function wbtbWakeTime(horaDormir: string, horas = 5): string {
  const h = Math.min(6, Math.max(4, horas));
  return toHHMM(toMin(horaDormir) + Math.round(h * 60));
}

/** Milisegundos desde `now` hasta la próxima ocurrencia de `hhmm` (hora local). */
export function msUntil(hhmm: string, now: Date = new Date()): number {
  const target = new Date(now);
  const [h, m] = hhmm.split(":").map(Number);
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return target.getTime() - now.getTime();
}

/** Volumen de la alarma progresiva: de casi nada a 0.6 en `rampSec` segundos (RF-27). */
export function alarmVolume(elapsedSec: number, rampSec = 90): number {
  const t = Math.min(1, Math.max(0, elapsedSec / rampSec));
  return 0.02 + 0.58 * t * t;
}
