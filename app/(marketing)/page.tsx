import Link from "next/link";
import { t } from "@/lib/i18n/es-MX";

export default function Landing() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 p-6">
      <h1 className="text-4xl font-semibold leading-tight">{t.app.lema}</h1>
      <p className="text-lg text-muted">
        Una voz suave te guía a dormir con técnicas como MILD, WBTB, WILD y SSILD. Te escucha si susurras
        algo, ajusta el ritmo y lleva tu diario de sueños.
      </p>
      <ul className="flex flex-col gap-2 text-muted">
        <li>El micrófono solo envía audio cuando detecta tu voz, nunca toda la noche.</li>
        <li>Tu diario se guarda cifrado; nadie más puede leerlo.</li>
        <li>Puedes exportar o borrar todos tus datos cuando quieras.</li>
      </ul>
      <div className="flex gap-3">
        <Link href="/entrar" className="min-h-16 rounded-2xl bg-accent px-8 text-lg font-medium text-background flex items-center">
          Empezar
        </Link>
        <Link href="/privacidad" className="min-h-16 px-4 text-muted underline flex items-center">
          Privacidad
        </Link>
      </div>
      <p className="text-xs text-muted">{t.app.noMedico}</p>
    </main>
  );
}
