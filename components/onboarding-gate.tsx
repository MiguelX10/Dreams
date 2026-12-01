"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import type { Usuario } from "@/lib/types";

interface ProfileState {
  perfil: Usuario | null;
  recargar: () => Promise<void>;
}

const ProfileContext = createContext<ProfileState>({ perfil: null, recargar: async () => {} });
export const useProfile = () => useContext(ProfileContext);

/** Carga el perfil y manda al onboarding si aún no lo completa (RF-02). */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Usuario | null>(null);
  const [error, setError] = useState(false);

  const cargar = useCallback(
    () =>
      apiJson<{ perfil: Usuario | null }>("/api/me")
        .then(({ perfil }) => {
          if (!perfil) router.replace("/onboarding");
          else setPerfil(perfil);
        })
        .catch(() => setError(true)),
    [router],
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  const recargar = async () => {
    await cargar();
  };

  if (error) return <p className="p-6 text-danger">{t.comun.error}</p>;
  if (!perfil) return <p className="p-6 text-muted">{t.comun.cargando}</p>;
  return <ProfileContext.Provider value={{ perfil, recargar }}>{children}</ProfileContext.Provider>;
}
