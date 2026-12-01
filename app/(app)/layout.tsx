import { RequireAuth } from "@/components/require-auth";
import { OnboardingGate } from "@/components/onboarding-gate";
import { AppNav } from "@/components/app-nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <RequireAuth>
      <OnboardingGate>
        <div className="flex flex-1 flex-col pb-28">
          <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-8">{children}</main>
          <AppNav />
        </div>
      </OnboardingGate>
    </RequireAuth>
  );
}
