"use client";

import { useRef } from "react";
import { gsap, reducedMotion, setupGsap, useGSAP } from "@/lib/motion";

setupGsap();

/**
 * Luna creciente con halo que "respira", órbita que se dibuja (DrawSVG)
 * y tres estrellas que giran a distinta velocidad.
 */
export function Moon({ size = 220, className = "" }: { size?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (reducedMotion()) return;
      const tl = gsap.timeline();
      tl.from(".moon-body", { scale: 0.6, autoAlpha: 0, rotate: -40, transformOrigin: "50% 50%", duration: 1.6 })
        .from(".moon-orbit", { drawSVG: "0%", duration: 2, ease: "power2.inOut" }, 0.3)
        .from(".moon-star", { scale: 0, autoAlpha: 0, transformOrigin: "50% 50%", stagger: 0.15, duration: 0.8, ease: "back.out(3)" }, 0.9);

      gsap.to(".moon-halo", { scale: 1.12, opacity: 0.35, transformOrigin: "50% 50%", duration: 4, repeat: -1, yoyo: true, ease: "breath" });
      gsap.to(".moon-body", { y: -6, duration: 5, repeat: -1, yoyo: true, ease: "sine.inOut" });
      gsap.utils.toArray<SVGGElement>(".moon-spin").forEach((g, i) =>
        gsap.to(g, { rotate: 360, transformOrigin: "100px 100px", duration: 40 + i * 25, repeat: -1, ease: "none" }),
      );
    },
    { scope: ref },
  );

  return (
    <svg ref={ref} viewBox="0 0 200 200" width={size} height={size} className={className} aria-hidden>
      <defs>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="moonFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5f0ff" />
          <stop offset="100%" stopColor="#b9a6fb" />
        </linearGradient>
        <mask id="crescent">
          <rect width="200" height="200" fill="white" />
          <circle cx="122" cy="86" r="48" fill="black" />
        </mask>
      </defs>
      <circle className="moon-halo" cx="100" cy="100" r="92" fill="url(#halo)" opacity="0.25" />
      <circle className="moon-orbit" cx="100" cy="100" r="86" fill="none" stroke="#c4b5fd" strokeOpacity="0.25" strokeWidth="0.8" strokeDasharray="2 5" />
      <g className="moon-body">
        <circle cx="100" cy="100" r="54" fill="url(#moonFill)" mask="url(#crescent)" />
      </g>
      {[
        [186, 100, 2.6],
        [100, 14, 2],
        [30, 150, 1.6],
      ].map(([x, y, r], i) => (
        <g key={i} className="moon-spin">
          <circle className="moon-star" cx={x} cy={y} r={r} fill="#ede9fe" />
        </g>
      ))}
    </svg>
  );
}
