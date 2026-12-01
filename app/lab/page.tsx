"use client";

import { useRef, useState } from "react";
import type { MicVAD } from "@ricky0123/vad-web";
import { RequireAuth } from "@/components/require-auth";
import { Button, Card, Select } from "@/components/ui";
import { createVad } from "@/lib/voice/vad";
import { SessionPlayer } from "@/lib/voice/player";
import { b64ToArrayBuffer, sendTurn } from "@/lib/voice/transport";
import { connectRealtime, type RealtimeConnection } from "@/lib/voice/providers/realtime-client";
import { percentile } from "@/lib/voice/metrics";
import { isPrivate } from "@/lib/ai/mode";

/**
 * Fase 0 — laboratorio de voz. Mide latencia (RNF-01), barge-in (RNF-02) y
 * permite comparar la opción A (realtime) con la B (pipeline).
 */
type Mode = "pipeline" | "realtime";
type Sensitivity = "susurro" | "normal" | "estricto";

export default function LabPage() {
  return (
    <RequireAuth>
      <Lab />
    </RequireAuth>
  );
}

function Lab() {
  const [mode, setMode] = useState<Mode>("pipeline");
  const [sens, setSens] = useState<Sensitivity>("susurro");
  const [running, setRunning] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [bargeIns, setBargeIns] = useState<number[]>([]);
  const vadRef = useRef<MicVAD | null>(null);
  const playerRef = useRef<SessionPlayer | null>(null);
  const rtRef = useRef<RealtimeConnection | null>(null);
  const speechEndAt = useRef(0);

  const add = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} ${m}`, ...l].slice(0, 200));

  async function start() {
    const player = new SessionPlayer();
    await player.unlock();
    playerRef.current = player;

    const vad = await createVad(
      {
        onSpeechStart: () => {
          setSpeaking(true);
          // Barge-in: si la IA está hablando, cortar ya.
          if (player.isSpeaking) {
            const t0 = performance.now();
            player.stopVoice();
            setBargeIns((b) => [...b, Math.round(performance.now() - t0 + 40)]);
            add("barge-in: voz cortada");
          }
          if (rtRef.current) {
            rtRef.current.interrupt();
            rtRef.current.setMicOpen(true);
          }
        },
        onMisfire: () => {
          setSpeaking(false);
          rtRef.current?.setMicOpen(false);
          add("ruido corto descartado");
        },
        onSpeechEnd: async (audio) => {
          setSpeaking(false);
          speechEndAt.current = performance.now();
          if (mode === "realtime") {
            // Dejar la pista abierta un instante para que el modelo reciba el final.
            setTimeout(() => rtRef.current?.setMicOpen(false), 400);
            return;
          }
          add(`voz detectada (${(audio.length / 16000).toFixed(1)} s) → enviando`);
          try {
            const r = await sendTurn(audio, { tecnica: "MILD" });
            add(`“${r.transcripcion}” → ${r.tipo}/${r.accion} (servidor ${r.latenciaServidorMs} ms)`);
            if (r.audioB64) {
              const buf = await player.decode(b64ToArrayBuffer(r.audioB64));
              const lat = Math.round(performance.now() - speechEndAt.current);
              setLatencies((l) => [...l, lat]);
              add(`respuesta en ${lat} ms: ${r.texto}`);
              await player.playVoice(buf);
            }
          } catch (e) {
            add(`error: ${e instanceof Error ? e.message : "desconocido"}`);
          }
        },
      },
      { sensitivity: sens },
    );
    vadRef.current = vad;
    await vad.start();

    if (mode === "realtime") {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      rtRef.current = await connectRealtime(stream, (ev) => {
        if (ev.type === "output_audio_buffer.started" && speechEndAt.current) {
          const lat = Math.round(performance.now() - speechEndAt.current);
          setLatencies((l) => [...l, lat]);
          add(`realtime: respuesta en ${lat} ms`);
        }
      });
      add("realtime conectado");
    }

    // Wake lock: mantener la pantalla encendida (Safari iOS, SRS §2.5).
    try {
      await navigator.wakeLock?.request("screen");
    } catch {
      add("wake lock no disponible");
    }
    setRunning(true);
    add(`escuchando (${mode}, ${sens})`);
  }

  async function stop() {
    await vadRef.current?.destroy();
    rtRef.current?.close();
    await playerRef.current?.close();
    vadRef.current = null;
    rtRef.current = null;
    playerRef.current = null;
    setRunning(false);
    add("detenido");
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-5">
      <h1 className="text-2xl font-semibold">Laboratorio de voz (Fase 0)</h1>
      {isPrivate() && (
        <p role="status" className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">
          El laboratorio mide el canal de voz del servidor, que solo existe en modo completo. Para usarlo, pon
          NEXT_PUBLIC_AI_MODE=completo en .env.local y prueba solo con datos inventados (D-06).
        </p>
      )}
      <Card className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-sm">
          <span className="text-muted">Canal</span>
          <Select value={mode} disabled={running} onChange={(e) => setMode(e.target.value as Mode)}>
            <option value="pipeline">B · Pipeline STT → LLM → TTS</option>
            <option value="realtime">A · Realtime voz a voz</option>
          </Select>
        </label>
        <label className="flex flex-col text-sm">
          <span className="text-muted">Sensibilidad VAD</span>
          <Select value={sens} disabled={running} onChange={(e) => setSens(e.target.value as Sensitivity)}>
            <option value="susurro">Susurro</option>
            <option value="normal">Normal</option>
            <option value="estricto">Estricto (ronquidos)</option>
          </Select>
        </label>
        <Button big onClick={running ? stop : start}>
          {running ? "Detener" : "Iniciar"}
        </Button>
        <span aria-live="polite" className={`ml-auto h-4 w-4 rounded-full ${speaking ? "bg-accent" : "bg-surface-2"}`} title="Voz detectada" />
      </Card>

      <Card>
        <table className="w-full text-sm">
          <thead className="text-muted">
            <tr>
              <th className="text-left">Métrica</th>
              <th className="text-right">Valor</th>
              <th className="text-right">Meta</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Latencia p50 / p95 ({latencies.length})</td>
              <td className="text-right">
                {percentile(latencies, 50)} / {percentile(latencies, 95)} ms
              </td>
              <td className="text-right">≤ 1000 / 1500 ms</td>
            </tr>
            <tr>
              <td>Corte por barge-in ({bargeIns.length})</td>
              <td className="text-right">{percentile(bargeIns, 95)} ms</td>
              <td className="text-right">≤ 300 ms</td>
            </tr>
          </tbody>
        </table>
      </Card>

      <Card>
        <ol className="max-h-96 overflow-auto font-mono text-xs text-muted">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      </Card>
    </main>
  );
}
