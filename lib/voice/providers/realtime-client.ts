"use client";

import { apiJson } from "@/lib/api-client";

/**
 * Opción A: canal realtime voz-a-voz por WebRTC (Fase 0, para comparar con el pipeline).
 *
 * Privacidad (SEG-01): la pista del micrófono se mantiene DESHABILITADA y solo se
 * habilita mientras el VAD local detecta voz. Así no se transmite un stream continuo.
 */
export interface RealtimeConnection {
  setMicOpen(open: boolean): void;
  interrupt(): void;
  close(): void;
  remoteAudio: HTMLAudioElement;
}

export async function connectRealtime(stream: MediaStream, onEvent?: (e: { type: string }) => void): Promise<RealtimeConnection> {
  const { value } = await apiJson<{ value: string }>("/api/token", { method: "POST", body: "{}" });

  const pc = new RTCPeerConnection();
  const remoteAudio = new Audio();
  remoteAudio.autoplay = true;
  pc.ontrack = (e) => {
    remoteAudio.srcObject = e.streams[0];
  };

  const track = stream.getAudioTracks()[0];
  track.enabled = false; // cerrado hasta que el VAD detecte voz
  pc.addTrack(track, stream);

  const dc = pc.createDataChannel("oai-events");
  dc.onmessage = (m) => {
    try {
      const ev = JSON.parse(String(m.data)) as { type: string };
      onEvent?.(ev);
    } catch {
      /* ignorar mensajes mal formados */
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const res = await fetch("https://api.openai.com/v1/realtime/calls", {
    method: "POST",
    body: offer.sdp,
    headers: { Authorization: `Bearer ${value}`, "Content-Type": "application/sdp" },
  });
  if (!res.ok) {
    pc.close();
    throw new Error(`Realtime ${res.status}`);
  }
  await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });

  return {
    remoteAudio,
    setMicOpen: (open) => {
      track.enabled = open;
    },
    interrupt: () => {
      // Barge-in: cortar la respuesta en curso y silenciar localmente de inmediato.
      remoteAudio.muted = true;
      if (dc.readyState === "open") dc.send(JSON.stringify({ type: "response.cancel" }));
      setTimeout(() => {
        remoteAudio.muted = false;
      }, 250);
    },
    close: () => {
      dc.close();
      pc.close();
      track.enabled = false;
    },
  };
}
