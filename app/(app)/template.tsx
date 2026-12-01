"use client";

import { useRef, type ReactNode } from "react";
import { gsap, reducedMotion, setupGsap, useGSAP } from "@/lib/motion";

setupGsap();

/**
 * Transición entre páginas: `template` se vuelve a montar en cada navegación.
 * La página entra flotando y los elementos con `data-reveal` aparecen escalonados.
 */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (reducedMotion()) return;
      const tl = gsap.timeline();
      tl.from(ref.current, { autoAlpha: 0, y: 14, duration: 0.6 });
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current);
      if (items.length) {
        tl.from(items, { autoAlpha: 0, y: 22, filter: "blur(6px)", stagger: 0.07, duration: 0.9, clearProps: "filter" }, 0.05);
      }
    },
    { scope: ref },
  );
  return <div ref={ref}>{children}</div>;
}
