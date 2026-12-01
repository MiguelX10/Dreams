"use client";

import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { CustomEase } from "gsap/CustomEase";

/**
 * Configuración central de animaciones (GSAP).
 * GSAP anima vía CSSOM (element.style), compatible con la CSP estricta.
 * Todas las animaciones respetan `prefers-reduced-motion` (WCAG 2.2, RNF-10).
 */
let registered = false;
export function setupGsap() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, DrawSVGPlugin, CustomEase);
  CustomEase.create("dream", "M0,0 C0.16,1 0.3,1 1,1"); // salida suave tipo "flotar"
  CustomEase.create("breath", "M0,0 C0.37,0 0.63,1 1,1");
  gsap.defaults({ ease: "dream", duration: 0.9 });
  registered = true;
}

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export { gsap, useGSAP, ScrollTrigger, SplitText };
