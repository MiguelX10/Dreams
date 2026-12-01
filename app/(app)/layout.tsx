import Link from "next/link";
import { RequireAuth } from "@/components/require-auth";
import { OnboardingGate } from "@/components/onboarding-gate";
import { t } from "@/lib/i18n/es-MX";

const NAV = [
  { href: "/inicio", label: t.nav.inicio },
  { href: "/diario", label: t.nav.diario },
  { href: "/sesion/nueva", label: t.nav.sesion },
  { href: "/progreso", label: t.nav.progreso },
  { href: "/ajustes", label: t.nav.ajustes },
] as const;

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <RequireAuth>
      <OnboardingGate>
        <div className="flex flex-1 flex-col pb-20">
          <main className="mx-auto w-full max-w-2xl flex-1 p-5">{children}</main>
          <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 border-t border-surface-2 bg-background/95 backdrop-blur">
            <ul className="mx-auto flex max-w-2xl justify-around">
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="flex min-h-14 items-center px-3 text-sm text-muted hover:text-foreground">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </OnboardingGate>
    </RequireAuth>
  );
}
