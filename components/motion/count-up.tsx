"use client";

import { useRef } from "react";
import { gsap, reducedMotion, setupGsap, useGSAP } from "@/lib/motion";

setupGsap();

/** Número que cuenta desde 0 hasta `value` al aparecer. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const el = ref.current!;
      if (reducedMotion()) {
        el.textContent = String(value);
        return;
      }
      const obj = { n: 0 };
      gsap.to(obj, {
        n: value,
        duration: 1.4,
        ease: "power3.out",
        onUpdate: () => {
          el.textContent = String(Math.round(obj.n));
        },
      });
    },
    { dependencies: [value] },
  );
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      0
    </span>
  );
}
