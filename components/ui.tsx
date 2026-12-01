"use client";

import { useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { gsap, reducedMotion } from "@/lib/motion";

/** Componentes base. Botones grandes y alto contraste (RNF-09, RNF-10). */

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "shine bg-gradient-to-br from-[#d8ccff] via-accent to-accent-strong text-[#120f2a] glow hover:brightness-110",
  secondary: "glass text-foreground hover:bg-surface-2",
  ghost: "bg-transparent text-muted hover:text-foreground",
  danger: "bg-transparent text-danger border border-danger/40 hover:bg-danger/10",
};

/** Botón con micro-interacción: se "hunde" al presionarlo y rebota al soltar. */
export function Button({
  variant = "primary",
  big = false,
  className = "",
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const press = (scale: number, ease: string) => {
    if (!reducedMotion() && ref.current) gsap.to(ref.current, { scale, duration: 0.25, ease });
  };
  return (
    <button
      ref={ref}
      {...props}
      onPointerDown={(e) => {
        press(0.96, "power2.out");
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        press(1, "elastic.out(1, 0.4)");
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        press(1, "power2.out");
        onPointerLeave?.(e);
      }}
      className={`${variants[variant]} ${big ? "min-h-16 text-lg px-8" : "min-h-11 px-5"} rounded-2xl font-medium transition-[background,filter,color] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    />
  );
}

export function Card({ children, className = "", reveal = true }: { children: ReactNode; className?: string; reveal?: boolean }) {
  return (
    <section data-reveal={reveal ? "" : undefined} className={`glass rounded-3xl p-5 ${className}`}>
      {children}
    </section>
  );
}

export function Heading({ children, kicker }: { children: ReactNode; kicker?: string }) {
  return (
    <header data-reveal className="mb-1">
      {kicker && <p className="mb-1 text-xs uppercase tracking-[0.25em] text-accent/80">{kicker}</p>}
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{children}</h1>
    </header>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted/80">{hint}</span>}
    </label>
  );
}

const inputCls =
  "min-h-11 rounded-xl bg-white/[0.06] px-3 text-foreground placeholder:text-muted/60 border border-border transition-colors focus:border-accent focus:bg-white/[0.09] outline-none";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ""} [&>option]:bg-[#141433]`} />;
}

/** Interruptor accesible (checkbox nativo) con estilo de switch. */
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-2.5">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-white/10 ring-1 ring-border transition-colors peer-checked:bg-accent-strong peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-foreground after:shadow after:transition-transform peer-checked:after:translate-x-5"
      />
      <span>
        <span className="block">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}
