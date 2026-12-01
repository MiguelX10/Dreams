"use client";

import { useRef, useState } from "react";
import { gsap, reducedMotion, setupGsap, useGSAP } from "@/lib/motion";

setupGsap();

/**
 * Guía visual de respiración para el protocolo de calma (BIE-02):
 * inhalar 4 s · sostener 2 s · exhalar 6 s. Muy tenue para no despertar.
 */
export function Breathing({ dim = false }: { dim?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState("Inhala");

  useGSAP(
    () => {
      if (reducedMotion()) return;
      const tl = gsap.timeline({ repeat: -1 });
      tl.call(() => setFase("Inhala"))
        .to(".breath-core", { scale: 1.6, duration: 4, ease: "breath" })
        .to(".breath-ring", { scale: 1.9, opacity: 0.5, duration: 4, ease: "breath" }, "<")
        .call(() => setFase("Sostén"))
        .to({}, { duration: 2 })
        .call(() => setFase("Exhala"))
        .to(".breath-core", { scale: 1, duration: 6, ease: "breath" })
        .to(".breath-ring", { scale: 1, opacity: 0.15, duration: 6, ease: "breath" }, "<");
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={`flex flex-col items-center gap-8 ${dim ? "opacity-60" : ""}`}>
      <div className="relative flex h-56 w-56 items-center justify-center">
        <div className="breath-ring absolute h-28 w-28 rounded-full border border-[#6d64a8] opacity-15" />
        <div className="breath-core h-28 w-28 rounded-full bg-[radial-gradient(circle,#3b356e_0%,#14122b_70%)]" />
      </div>
      <p aria-live="polite" className="text-lg tracking-widest text-[#6d64a8]">
        {fase}
      </p>
    </div>
  );
}
