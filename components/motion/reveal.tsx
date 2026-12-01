"use client";

import { useRef, type ReactNode } from "react";
import { gsap, reducedMotion, setupGsap, useGSAP } from "@/lib/motion";

setupGsap();

/**
 * Entrada escalonada: los hijos con `data-reveal` flotan hacia arriba y aparecen
 * con un ligero desenfoque. Se vuelve a ejecutar cuando cambia `deps`.
 */
export function Reveal({ children, className = "", deps = [], stagger = 0.08 }: { children: ReactNode; className?: string; deps?: unknown[]; stagger?: number }) {
  const scope = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", scope.current);
      if (!items.length || reducedMotion()) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 24, filter: "blur(6px)" },
        { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 1, stagger, clearProps: "filter" },
      );
    },
    { scope, dependencies: deps },
  );
  return (
    <div ref={scope} className={className}>
      {children}
    </div>
  );
}
