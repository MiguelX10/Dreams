"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap, reducedMotion, setupGsap } from "@/lib/motion";

/**
 * Cielo estrellado de fondo: estrellas que titilan, deriva lenta con parallax
 * al mover el puntero y una estrella fugaz ocasional. Canvas único, pocas
 * partículas, se pausa cuando la pestaña no está visible (batería).
 */
interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  depth: number;
}

export function Starfield(props: { density?: number; dim?: number }) {
  const pathname = usePathname();
  // Durante una sesión nocturna la pantalla es casi negra: no animar nada (batería, RNF-06).
  const enSesion = /^\/sesion\/(?!nueva)/.test(pathname) || pathname === "/lab";
  if (enSesion) return null;
  return <StarCanvas {...props} />;
}

function StarCanvas({ density = 0.00012, dim = 1 }: { density?: number; dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setupGsap();
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars: Star[] = [];
    let w = 0;
    let h = 0;
    const pointer = { x: 0, y: 0 };
    const shooting = { x: -100, y: -100, len: 0, alpha: 0 };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(260, Math.floor(w * h * density));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.2 + 0.2,
        a: Math.random() * 0.6 + 0.2,
        depth: Math.random() * 0.8 + 0.2,
      }));
      if (!reducedMotion()) {
        stars.forEach((s) =>
          gsap.to(s, {
            a: Math.random() * 0.3 + 0.05,
            duration: gsap.utils.random(1.5, 4),
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: Math.random() * 3,
          }),
        );
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const px = s.x + pointer.x * s.depth * 12;
        const py = s.y + pointer.y * s.depth * 12;
        ctx.globalAlpha = s.a * dim;
        ctx.fillStyle = "#e9e4ff";
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (shooting.alpha > 0) {
        const grad = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - shooting.len, shooting.y - shooting.len * 0.4);
        grad.addColorStop(0, `rgba(233,228,255,${shooting.alpha * dim})`);
        grad.addColorStop(1, "rgba(233,228,255,0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(shooting.x - shooting.len, shooting.y - shooting.len * 0.4);
        ctx.stroke();
      }
    };

    const shoot = () => {
      if (document.hidden) return;
      Object.assign(shooting, { x: Math.random() * w * 0.6 + w * 0.3, y: Math.random() * h * 0.3, len: 0, alpha: 0 });
      gsap
        .timeline()
        .to(shooting, { alpha: 1, len: 120, duration: 0.25, ease: "power1.in" })
        .to(shooting, { x: "-=260", y: "-=104", duration: 0.9, ease: "power2.out" }, 0)
        .to(shooting, { alpha: 0, duration: 0.5 }, 0.5);
    };

    const onMove = (e: PointerEvent) => {
      gsap.to(pointer, { x: e.clientX / w - 0.5, y: e.clientY / h - 0.5, duration: 2, ease: "power2.out" });
    };

    resize();
    window.addEventListener("resize", resize);
    let shootTimer: ReturnType<typeof setInterval> | undefined;
    if (reducedMotion()) {
      draw();
    } else {
      gsap.ticker.add(draw);
      window.addEventListener("pointermove", onMove);
      shootTimer = setInterval(shoot, 9000);
    }
    const onVis = () => (document.hidden ? gsap.ticker.remove(draw) : !reducedMotion() && gsap.ticker.add(draw));
    document.addEventListener("visibilitychange", onVis);

    return () => {
      gsap.ticker.remove(draw);
      stars.forEach((s) => gsap.killTweensOf(s));
      gsap.killTweensOf(pointer);
      gsap.killTweensOf(shooting);
      clearInterval(shootTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [density, dim]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
