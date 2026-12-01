import type { Tecnica } from "@/lib/types";
import { PROMPT_VERSION } from "./index";

/**
 * Guiones pre-escritos para cuando no hay IA o conexión (RF-16, RNF-08).
 * No contienen datos personales, así que también pueden cachearse en el service worker.
 */
const BASE_RELAJACION = [
  "Acomódate. Deja que la cama sostenga todo tu peso.",
  "Respira por la nariz, lento. Y suelta el aire despacio.",
  "Afloja la frente. Los ojos. La mandíbula.",
  "Suelta los hombros. Los brazos se vuelven pesados.",
  "Tu pecho sube y baja solo. No tienes que hacer nada.",
  "Las piernas se aflojan. Los pies descansan.",
];

const NUCLEO: Record<Tecnica, string[]> = {
  MILD: [
    "Recuerda un sueño reciente. Cualquier detalle sirve.",
    "Imagina que vuelves a ese sueño. Esta vez notas algo extraño.",
    "Y te das cuenta: estoy soñando.",
    "Repite en tu mente: la próxima vez que sueñe, me daré cuenta de que estoy soñando.",
    "Otra vez, sin prisa: la próxima vez que sueñe, me daré cuenta.",
    "Deja que esa intención te acompañe mientras te duermes.",
  ],
  WBTB: [
    "Hola. Despertaste un momento. Está bien.",
    "¿Qué estabas soñando? Deja que vuelva sin forzarlo.",
    "Quédate tranquilo, despierto pero en calma.",
    "Ahora vuelve a acostarte con una intención: en mi próximo sueño, sabré que estoy soñando.",
    "Imagina que regresas al sueño que dejaste, y lo reconoces.",
  ],
  WILD: [
    "Quédate completamente quieto. No hace falta moverte.",
    "Observa la oscuridad detrás de tus párpados, como quien mira el cielo.",
    "Si aparecen imágenes, déjalas pasar. Solo mira.",
    "Puede que sientas vibraciones o escuches un zumbido. Es normal y es seguro.",
    "Tu cuerpo se duerme. Tu mente observa, tranquila.",
  ],
  SSILD: [
    "Lleva tu atención a la vista: la oscuridad tras tus ojos. Unos segundos.",
    "Ahora al oído: los sonidos del cuarto, y el silencio.",
    "Ahora al tacto: el peso del cuerpo, la temperatura de la sábana.",
    "Otra vez, vista. Oído. Tacto.",
    "Más lento ahora. Vista... oído... tacto...",
    "Suelta el ejercicio y deja que el sueño llegue solo.",
  ],
};

const CIERRE = ["Muy bien.", "Descansa.", "Aquí estoy.", "Duerme."];

export function fallbackScript(tecnica: Tecnica, duracionMin: number) {
  const lines = [...BASE_RELAJACION, ...NUCLEO[tecnica], ...CIERRE];
  // Repartir el tiempo restante en pausas, más largas hacia el final (fade out).
  const lecturaSeg = lines.length * 6;
  const restante = Math.max(0, duracionMin * 60 - lecturaSeg);
  const pesos = lines.map((_, i) => 1 + i / lines.length * 2);
  const total = pesos.reduce((a, b) => a + b, 0);
  return {
    titulo: `Sesión ${tecnica}`,
    segmentos: lines.map((texto, i) => ({
      texto,
      pausaSegundos: Math.min(60, Math.round((restante * pesos[i]) / total)),
    })),
    version: PROMPT_VERSION,
    origen: "respaldo" as const,
  };
}
