"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { t } from "@/lib/i18n/es-MX";

/**
 * Protege páginas privadas en el cliente. Es solo UX: la protección real está
 * en la API (cada petición verifica el token) y en las reglas de Firestore.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/entrar");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted" aria-busy="true">
        {t.comun.cargando}
      </div>
    );
  }
  return <>{children}</>;
}
