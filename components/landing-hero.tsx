"use client";

import Link from "next/link";
import { useRef } from "react";
import { Moon } from "@/components/motion/moon";
import { gsap, reducedMotion, ScrollTrigger, setupGsap, SplitText, useGSAP } from "@/lib/motion";
import { t } from "@/lib/i18n/es-MX";

setupGsap();

const FEATURES = [
  { k: "01", t: "Una voz que te guía", d: "Narración suave de MILD, WBTB, WILD y SSILD que se desvanece mientras te duermes." },
  { k: "02", t: "Te escucha si susurras", d: "Di “más despacio” o “para” y la guía se ajusta. Si duermes y hablas, solo lo anota." },
  { k: "03", t: "Diario en un toque", d: "Al despertar, graba tu sueño. La IA lo transcribe, lo etiqueta y encuentra tus dream signs." },
  { k: "04", t: "Privado de verdad", d: "Tu diario se cifra con una llave solo tuya. El micrófono nunca envía la noche entera." },
];

export function LandingHero() {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (reducedMotion()) return;
      const split = SplitText.create(".hero-title", { type: "words,chars", mask: "words" });
      const tl = gsap.timeline({ delay: 0.2 });
      tl.from(split.chars, { yPercent: 110, rotate: 8, autoAlpha: 0, stagger: 0.018, duration: 1.1, ease: "power4.out" })
        .from(".hero-sub", { y: 20, autoAlpha: 0, filter: "blur(8px)", duration: 1 }, "-=0.6")
        .from(".hero-cta > *", { y: 16, autoAlpha: 0, stagger: 0.1, duration: 0.8 }, "-=0.5")
        .from(".hero-moon", { scale: 0.8, autoAlpha: 0, duration: 1.6 }, 0);

      // Parallax de la luna al hacer scroll.
      gsap.to(".hero-moon", { yPercent: 30, ease: "none", scrollTrigger: { trigger: scope.current, start: "top top", end: "bottom top", scrub: true } });

      gsap.utils.toArray<HTMLElement>(".feature").forEach((el, i) => {
        gsap.from(el, {
          y: 50,
          autoAlpha: 0,
          rotateX: -12,
          transformPerspective: 800,
          duration: 1.1,
          delay: (i % 2) * 0.12,
          scrollTrigger: { trigger: el, start: "top 88%" },
        });
      });
      gsap.from(".promise li", { x: -16, autoAlpha: 0, stagger: 0.12, scrollTrigger: { trigger: ".promise", start: "top 85%" } });
      return () => {
        split.revert();
        ScrollTrigger.getAll().forEach((st) => st.kill());
      };
    },
    { scope },
  );

  return (
    <div ref={scope} className="mx-auto w-full max-w-5xl px-6">
      <section className="flex min-h-[92svh] flex-col-reverse items-center justify-center gap-10 py-16 md:flex-row md:justify-between">
        <div className="max-w-xl">
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-accent/80">Oneiro · sueños lúcidos</p>
          <h1 className="hero-title font-display text-5xl font-medium leading-[1.05] tracking-tight sm:text-6xl">
            Aprende a <span className="text-gradient">despertar</span> dentro de tus sueños
          </h1>
          <p className="hero-sub mt-6 text-lg text-muted">{t.app.lema}. Una voz suave te acompaña a dormir, te escucha si susurras y lleva tu diario por ti.</p>
          <div className="hero-cta mt-8 flex flex-wrap items-center gap-4">
            <Link href="/entrar" className="shine glow flex min-h-16 items-center rounded-2xl bg-gradient-to-br from-[#d8ccff] via-accent to-accent-strong px-8 text-lg font-medium text-[#120f2a]">
              Empezar esta noche
            </Link>
            <Link href="/privacidad" className="flex min-h-16 items-center px-2 text-muted underline-offset-4 hover:text-foreground hover:underline">
              Cómo cuidamos tu privacidad
            </Link>
          </div>
        </div>
        <div className="hero-moon">
          <Moon size={280} className="drop-shadow-[0_0_60px_rgba(167,139,250,0.35)]" />
        </div>
      </section>

      <section className="grid gap-5 pb-20 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <article key={f.k} className="feature glass rounded-3xl p-6">
            <p className="font-display text-sm text-accent/70">{f.k}</p>
            <h2 className="mt-2 font-display text-2xl">{f.t}</h2>
            <p className="mt-2 text-muted">{f.d}</p>
          </article>
        ))}
      </section>

      <section className="promise glass mb-20 rounded-3xl p-8">
        <h2 className="font-display text-2xl">Nuestra promesa</h2>
        <ul className="mt-4 flex flex-col gap-2 text-muted">
          <li>✦ El micrófono solo envía audio cuando detecta tu voz, nunca toda la noche.</li>
          <li>✦ Tu diario se guarda cifrado; nadie más puede leerlo, ni nuestro equipo.</li>
          <li>✦ Exporta o borra todos tus datos cuando quieras.</li>
        </ul>
        <p className="mt-6 text-xs text-muted/80">{t.app.noMedico}</p>
      </section>
    </div>
  );
}
