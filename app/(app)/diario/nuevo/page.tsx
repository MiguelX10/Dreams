"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DreamRecorder } from "@/components/dream-recorder";
import { DreamForm } from "@/components/dream-form";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { Heading } from "@/components/ui";

/** CU-01: registrar un sueño al despertar. */
function NuevoSueno() {
  const router = useRouter();
  const params = useSearchParams();
  const [texto, setTexto] = useState("");
  const [version, setVersion] = useState(0);

  return (
    <div className="flex flex-col gap-6">
      <Heading kicker="Al despertar">{t.diario.nuevo}</Heading>
      <DreamRecorder
        autoStart={params.get("grabar") === "1"}
        onText={(txt) => {
          setTexto((prev) => (prev ? `${prev}\n${txt}` : txt));
          setVersion((v) => v + 1);
        }}
      />
      <DreamForm
        key={version}
        initial={{ texto }}
        onSubmit={async (d) => {
          const { id } = await apiJson<{ id: string }>("/api/dreams", { method: "POST", body: JSON.stringify(d) });
          router.replace(`/diario/${id}`);
        }}
      />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <NuevoSueno />
    </Suspense>
  );
}
