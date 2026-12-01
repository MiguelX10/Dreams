/**
 * Personaliza un guion genérico EN NUESTRO SERVIDOR (modo privado, D-06):
 * el nombre, los objetivos y los dream signs nunca se envían al proveedor de IA.
 */
interface Segmento {
  texto: string;
  pausaSegundos: number;
  /** true = contiene datos del usuario: nunca se manda a un proveedor de voz. */
  personal?: boolean;
}

const clean = (s: string, max: number) => s.replace(/[<>{}\n\r]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function personalizeScript(
  segmentos: Segmento[],
  datos: { nombre: string; objetivos: string[]; dreamSigns: string[] },
  opts: { conNombre?: boolean } = {},
): Segmento[] {
  const nombre = clean(datos.nombre, 40);
  const signs = datos.dreamSigns.map((s) => clean(s, 30)).filter(Boolean).slice(0, 3);
  const objetivo = clean(datos.objetivos[0] ?? "", 80);
  const out = [...segmentos];

  // Saludo con el nombre al inicio.
  if (opts.conNombre !== false && nombre && out.length) {
    out[0] = { ...out[0], personal: true, texto: `${nombre}, ${out[0].texto.charAt(0).toLowerCase()}${out[0].texto.slice(1)}` };
  }

  // Dream signs e intención a mitad del guion, antes del desvanecimiento.
  const extra: Segmento[] = [];
  if (signs.length) {
    extra.push({ texto: `Algunas cosas aparecen seguido en tus sueños: ${signs.join(", ")}.`, pausaSegundos: 6, personal: true });
    extra.push({ texto: `Si vuelves a ver ${signs[0]}, pregúntate con calma: ¿estoy soñando?`, pausaSegundos: 10, personal: true });
  }
  if (objetivo) extra.push({ texto: `Cuando te des cuenta de que sueñas, recuerda lo que quieres: ${objetivo}.`, pausaSegundos: 10, personal: true });

  const mid = Math.max(1, Math.floor(out.length * 0.55));
  out.splice(mid, 0, ...extra);
  return out;
}
