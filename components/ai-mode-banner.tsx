"use client";

import { aiMode } from "@/lib/ai/mode";

/**
 * Aviso permanente cuando la IA corre en modo completo (D-06): en el plan gratuito
 * de Gemini, Google puede usar y revisar lo enviado. No se puede cerrar a propósito.
 */
export function AiModeBanner() {
  if (aiMode() !== "completo") return null;
  return (
    <div role="alert" className="sticky top-0 z-50 bg-[#3b1d0a] px-4 py-2 text-center text-xs text-[#fcd9b6]">
      Modo de prueba con IA completa: lo que escribas o digas puede ser revisado por el proveedor. Usa solo datos inventados.
    </div>
  );
}
