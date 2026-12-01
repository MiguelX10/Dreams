"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MicVAD } from "@ricky0123/vad-web";
import { apiJson } from "@/lib/api-client";
import { t } from "@/lib/i18n/es-MX";
import { CALM_SCRIPT, CRISIS_SCRIPT, LINEA_DE_LA_VIDA } from "@/lib/safety/calm-protocol";
import { pauseMultiplier, voiceGain } from "@/lib/voice/fade";
import { SessionPlayer, type Ambiente } from "@/lib/voice/player";
import { initialState, progress, reduce, type Accion } from "@/lib/voice/session-state";
import { TtsCache } from "@/lib/voice/tts-cache";
import { b64ToArrayBuffer, sendTurn } from "@/lib/voice/transport";
import { createVad } from "@/lib/voice/vad";
import { Breathing } from "@/components/motion/breathing";
import { gsap, reducedMotion, useGSAP } from "@/lib/motion";
import { alarmVolume, msUntil } from "@/lib/wbtb";

export interface SessionData {
  id: string;
  tecnica: string;
  escuchaActiva: boolean;
  ambiente: Ambiente;
  velocidad: number;
  wbtb?: { horaAlarma: string; vigiliaMin: number; siguiente: string } | null;
  guion: { titulo: string; segmentos: { texto: string; pausaSegundos: number }[] };
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const id = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(id);
      resolve();
    });
  });

/**
 * Pantalla de sesión en curso (SRS §6.1): casi negra, indicador de micrófono (RF-25),
 * gestos grandes para pausar/terminar (RF-15) y botón de despertar siempre visible.
 */
export function SessionRunner({ data }: { data: SessionData }) {
  const router = useRouter();
  const total = data.guion.segmentos.length;
  const [state, dispatchRaw] = useReducer(reduce, initialState(total, data.velocidad));
  const stateRef = useRef(state);
  const [started, setStarted] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [offline, setOffline] = useState(false);
  const [helpline, setHelpline] = useState(false);
  const [despierto, setDespierto] = useState(false);
  const [cargados, setCargados] = useState(0);
  const [fase, setFase] = useState<"sesion" | "esperando" | "alarma">("sesion");
  const alarmStop = useRef<(() => void) | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Halo casi imperceptible que "respira" alrededor del botón central (ritmo de ~6 resp/min).
  useGSAP(
    () => {
      if (reducedMotion()) return;
      gsap.to(".session-orb", { scale: 1.08, opacity: 0.9, duration: 5, repeat: -1, yoyo: true, ease: "sine.inOut" });
      gsap.from(".session-ui", { autoAlpha: 0, duration: 2.5, ease: "power1.out" });
    },
    { scope: rootRef, dependencies: [started] },
  );

  const playerRef = useRef<SessionPlayer | null>(null);
  const cacheRef = useRef<TtsCache | null>(null);
  const vadRef = useRef<MicVAD | null>(null);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const waitAbort = useRef<AbortController | null>(null);
  const interrupted = useRef(false);

  const dispatch = useCallback((a: Accion) => {
    stateRef.current = reduce(stateRef.current, a);
    dispatchRaw(a);
    waitAbort.current?.abort(); // despertar el loop para que reaccione
  }, []);

  // ---------- Bucle de narración ----------
  const runLoop = useCallback(async () => {
    const player = playerRef.current!;
    const cache = cacheRef.current!;
    let calmLine = 0;
    while (stateRef.current.modo !== "terminada") {
      const s = stateRef.current;
      waitAbort.current = new AbortController();
      const signal = waitAbort.current.signal;

      if (s.pausada || s.modo === "pasivo") {
        await sleep(60_000, signal);
        continue;
      }
      if (s.modo === "calma" || s.modo === "crisis") {
        const lines = s.modo === "calma" ? CALM_SCRIPT : CRISIS_SCRIPT;
        if (calmLine >= lines.length) {
          await sleep(60_000, signal);
          continue;
        }
        try {
          player.setVoiceLevel(0.8);
          await player.playVoice(await player.decode(await cache.fixed(s.modo, calmLine)));
        } catch {
          /* sin red: el texto sigue visible en pantalla */
        }
        calmLine++;
        await sleep(4000, signal);
        continue;
      }
      calmLine = 0;

      const seg = data.guion.segmentos[s.indice];
      if (!seg) {
        dispatch({ tipo: "siguiente" });
        continue;
      }
      try {
        const buf = await player.decode(await cache.get(s.indice));
        player.setVoiceLevel(voiceGain(progress(s)) * s.volumen);
        interrupted.current = false;
        const r = await player.playVoice(buf);
        if (r === "stopped" || interrupted.current) continue; // barge-in: se repite el segmento después
      } catch {
        setOffline(true);
      }
      // Pausa entre segmentos. Si algo despierta al bucle (un comando o un turno de voz),
      // se sigue esperando lo que falta, salvo que el estado haya cambiado.
      const deadline = Date.now() + seg.pausaSegundos * 1000 * pauseMultiplier(stateRef.current.velocidad);
      const same = () => stateRef.current.indice === s.indice && !stateRef.current.pausada && stateRef.current.modo === "guia";
      while (Date.now() < deadline && same()) {
        waitAbort.current = new AbortController();
        await sleep(deadline - Date.now(), waitAbort.current.signal);
      }
      if (same()) dispatch({ tipo: "siguiente" });
    }
  }, [data.guion.segmentos, dispatch]);

  // ---------- Escucha activa ----------
  const startListening = useCallback(async () => {
    const player = playerRef.current!;
    const vad = await createVad(
      {
        onSpeechStart: () => {
          setEscuchando(true);
          if (player.isSpeaking) {
            interrupted.current = true;
            player.stopVoice(); // barge-in (RF-22)
          }
        },
        onMisfire: () => setEscuchando(false),
        onSpeechEnd: async (audio) => {
          setEscuchando(false);
          try {
            const r = await sendTurn(audio, { sesionId: data.id, segmento: stateRef.current.indice });
            setOffline(false);
            if (r.accion === "crisis") {
              setHelpline(true);
              dispatch({ tipo: "crisis" });
              return;
            }
            if (r.accion === "calma") {
              dispatch({ tipo: "calma" });
              return;
            }
            if (r.audioB64 && r.accion !== "nada") {
              player.setVoiceLevel(Math.max(0.35, voiceGain(progress(stateRef.current)) * stateRef.current.volumen));
              await player.playVoice(await player.decode(b64ToArrayBuffer(r.audioB64)));
            }
            if (r.accion === "comando" && r.comando) {
              dispatch({ tipo: "comando", comando: r.comando as never });
              if (r.comando === "terminar") void end("completada");
            } else if (r.ajuste === "mas-lento") {
              dispatch({ tipo: "comando", comando: "mas-lento" });
            } else if (r.ajuste === "pausar") {
              dispatch({ tipo: "comando", comando: "pausar" });
            }
          } catch {
            setOffline(!navigator.onLine);
          } finally {
            waitAbort.current?.abort();
          }
        },
      },
      { sensitivity: "susurro" },
    );
    vadRef.current = vad;
    await vad.start();
    setMicOn(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.id, dispatch]);

  async function requestWakeLock() {
    try {
      wakeRef.current = (await navigator.wakeLock?.request("screen")) ?? null;
    } catch {
      /* no soportado */
    }
  }

  // Debe iniciarse con un toque: iOS solo permite audio y micrófono tras un gesto.
  async function start() {
    const player = new SessionPlayer();
    await player.unlock();
    playerRef.current = player;
    cacheRef.current = new TtsCache(data.id);
    void cacheRef.current.prefetchAll(total, setCargados);
    await player.startAmbient(data.ambiente);
    await requestWakeLock();
    setStarted(true);
    if (data.wbtb) {
      // RF-26/27: dormir hasta la hora calculada y despertar con alarma progresiva.
      setFase("esperando");
      player.setAmbientLevel(0.15, 30);
      const espera = new AbortController();
      alarmStop.current = () => espera.abort();
      await sleep(msUntil(data.wbtb.horaAlarma), espera.signal);
      if (stateRef.current.modo === "terminada") return;
      setFase("alarma");
      await progressiveAlarm(player);
      setFase("sesion");
      player.setAmbientLevel(0.25, 5);
    }
    if (data.escuchaActiva) {
      try {
        await startListening();
      } catch {
        setMicOn(false); // la sesión sigue sin escucha activa (BIE-06)
      }
    }
    void runLoop();
  }

  async function stopListening() {
    await vadRef.current?.destroy();
    vadRef.current = null;
    setMicOn(false);
  }

  async function end(resultado: "completada" | "interrumpida") {
    dispatch({ tipo: "comando", comando: "terminar" });
    alarmStop.current?.();
    await stopListening();
    playerRef.current?.stopVoice(true);
    playerRef.current?.setAmbientLevel(0, 3);
    await new Promise((r) => setTimeout(r, 1500));
    await playerRef.current?.close();
    playerRef.current = null;
    cacheRef.current?.clear();
    await wakeRef.current?.release().catch(() => undefined);
    await apiJson(`/api/session/${encodeURIComponent(data.id)}/finish`, { method: "POST", body: JSON.stringify({ resultado }) }).catch(() => undefined);
  }

  /** Alarma suave que sube de volumen hasta que la persona toca "Estoy despierto" (RF-27). */
  function progressiveAlarm(player: SessionPlayer): Promise<void> {
    return new Promise((resolve) => {
      const ctx = new AudioContext();
      const t0 = ctx.currentTime;
      let stopped = false;
      const ring = () => {
        if (stopped) return;
        const vol = alarmVolume(ctx.currentTime - t0);
        [392, 523.25].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sine";
          o.frequency.value = f;
          const at = ctx.currentTime + i * 0.6;
          g.gain.setValueAtTime(0, at);
          g.gain.linearRampToValueAtTime(vol, at + 0.2);
          g.gain.linearRampToValueAtTime(0, at + 1.4);
          o.connect(g).connect(ctx.destination);
          o.start(at);
          o.stop(at + 1.5);
        });
        navigator.vibrate?.([200, 300, 200]);
        setTimeout(ring, 4000);
      };
      ring();
      alarmStop.current = () => {
        stopped = true;
        void ctx.close();
        void player.unlock();
        resolve();
      };
    });
  }

  /** Despertar con luz y sonido (BIE-02). */
  async function despertar() {
    setDespierto(true);
    const ctx = new AudioContext();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.4);
      g.gain.linearRampToValueAtTime(0.25, ctx.currentTime + i * 0.4 + 0.1);
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.4 + 1.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.4);
      o.stop(ctx.currentTime + i * 0.4 + 1.6);
    });
    await end("interrumpida");
  }

  // Reactivar wake lock al volver a la pestaña; detectar red.
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && started && void requestWakeLock();
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [started]);

  // Limpieza al salir de la página.
  useEffect(
    () => () => {
      stateRef.current = { ...stateRef.current, modo: "terminada" };
      waitAbort.current?.abort();
      void vadRef.current?.destroy();
      void playerRef.current?.close();
      void wakeRef.current?.release().catch(() => undefined);
    },
    [],
  );

  if (despierto) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#f3e8d0] p-6 text-center text-[#1a1530]">
        <p className="text-2xl font-semibold">Ya estás despierto. Todo está bien.</p>
        {helpline && <p className="max-w-sm">{t.sesion.ayuda}</p>}
        <button className="min-h-16 rounded-2xl bg-[#1a1530] px-8 text-lg text-[#f3e8d0]" onClick={() => router.replace("/diario/nuevo")}>
          Anotar mi sueño
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="session-ui fixed inset-0 z-40 flex flex-col bg-session p-6 text-session-text select-none">
      <div className="flex items-center justify-between text-sm">
        <span>{data.guion.titulo}</span>
        {micOn && (
          <span className="flex items-center gap-2" aria-live="polite">
            <span className={`h-2.5 w-2.5 rounded-full ${escuchando ? "bg-accent" : "bg-session-text"}`} />
            {t.sesion.microfono}
          </span>
        )}
      </div>

      {offline && <p className="mt-3 text-center text-xs">{t.sesion.sinConexion}</p>}

      {fase !== "sesion" && data.wbtb && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          {fase === "esperando" ? (
            <>
              <p className="text-4xl tabular-nums">{data.wbtb.horaAlarma}</p>
              <p className="text-sm">Duerme. Te despertaré suavemente a esta hora.</p>
            </>
          ) : (
            <button
              onClick={() => alarmStop.current?.()}
              className="h-64 w-64 rounded-full border border-session-text/40 text-xl text-[#8f8bb8]"
            >
              Estoy despierto
            </button>
          )}
        </div>
      )}

      {helpline && (
        <div role="alert" className="mt-6 rounded-2xl border border-session-text/40 p-4 text-center text-base text-[#8f8bb8]">
          <p>{LINEA_DE_LA_VIDA.nombre}</p>
          <a href={`tel:${LINEA_DE_LA_VIDA.telefono.replace(/\s/g, "")}`} className="text-2xl underline">
            {LINEA_DE_LA_VIDA.telefono}
          </a>
          <p className="text-xs">24 h · gratis · Emergencias 911</p>
        </div>
      )}

      <div className={`flex flex-1 items-center justify-center ${fase !== "sesion" ? "hidden" : ""}`}>
        {!started ? (
          <button onClick={start} className="min-h-24 min-w-48 rounded-3xl border border-session-text/40 px-10 text-xl text-[#8f8bb8]">
            {t.sesion.iniciar}
          </button>
        ) : state.modo === "terminada" ? (
          <button onClick={() => router.replace("/inicio")} className="min-h-16 rounded-2xl border border-session-text/40 px-8">
            {t.comun.volver}
          </button>
        ) : state.modo === "calma" || state.modo === "crisis" ? (
          <Breathing dim />
        ) : (
          <button
            onClick={() => dispatch({ tipo: "comando", comando: state.pausada ? "reanudar" : "pausar" })}
            className="session-orb h-64 w-64 rounded-full border border-session-text/20 bg-[radial-gradient(circle,#0d0c1c_0%,#020205_70%)] text-lg opacity-70"
            aria-label={state.pausada ? t.sesion.reanudar : t.sesion.pausar}
          >
            {state.pausada ? t.sesion.reanudar : t.sesion.pausar}
          </button>
        )}
      </div>

      {started && state.modo !== "terminada" && (
        <div className="flex flex-col gap-3">
          {(state.modo === "calma" || state.modo === "crisis") && (
            <button onClick={() => dispatch({ tipo: "salir-calma" })} className="min-h-16 rounded-2xl border border-session-text/30">
              Estoy bien, seguir
            </button>
          )}
          <div className="flex gap-3">
            <button onClick={despertar} className="min-h-16 flex-1 rounded-2xl border border-session-text/40 text-[#8f8bb8]">
              {t.sesion.despertar}
            </button>
            <button onClick={() => void end("completada")} className="min-h-16 flex-1 rounded-2xl border border-session-text/30">
              {t.sesion.terminar}
            </button>
          </div>
          {micOn ? (
            <button onClick={stopListening} className="min-h-11 text-xs underline">
              Apagar escucha activa
            </button>
          ) : null}
          <p className="text-center text-xs">
            {cargados < total ? `Preparando audio ${cargados}/${total}` : ""} {state.modo === "pasivo" ? "Escuchando en silencio" : ""}
          </p>
        </div>
      )}
    </div>
  );
}
