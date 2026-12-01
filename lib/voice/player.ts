"use client";

/**
 * Reproductor de la sesión (RF-13, RF-14, RF-22):
 * - Canal de voz (TTS) y canal de ambiente (ruido rosa / lluvia) mezclados con Web Audio.
 * - Fade out gradual de la voz.
 * - Barge-in: `stopVoice()` corta la voz con una rampa de 40 ms (meta ≤ 300 ms, RNF-02).
 */
export type Ambiente = "ninguno" | "ruido-rosa" | "lluvia";

export class SessionPlayer {
  private ctx: AudioContext;
  private voiceGainNode: GainNode;
  private ambientGainNode: GainNode;
  private master: GainNode;
  private currentVoice: AudioBufferSourceNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private voiceLevel = 1;

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.voiceGainNode = this.ctx.createGain();
    this.ambientGainNode = this.ctx.createGain();
    this.voiceGainNode.connect(this.master);
    this.ambientGainNode.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.ambientGainNode.gain.value = 0.25;
  }

  /** Debe llamarse desde un gesto del usuario (requisito de iOS/Safari). */
  async unlock(): Promise<void> {
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  get isSpeaking(): boolean {
    return this.currentVoice !== null;
  }

  async decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
    return this.ctx.decodeAudioData(bytes.slice(0));
  }

  /** Reproduce un clip de voz y resuelve cuando termina (o cuando se corta). */
  playVoice(buffer: AudioBuffer): Promise<"ended" | "stopped"> {
    this.stopVoice(true);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.voiceGainNode);
    this.voiceGainNode.gain.cancelScheduledValues(this.ctx.currentTime);
    this.voiceGainNode.gain.setValueAtTime(this.voiceLevel, this.ctx.currentTime);
    this.currentVoice = src;
    return new Promise((resolve) => {
      let stopped = false;
      src.onended = () => {
        if (this.currentVoice === src) this.currentVoice = null;
        resolve(stopped ? "stopped" : "ended");
      };
      (src as AudioBufferSourceNode & { _markStopped?: () => void })._markStopped = () => {
        stopped = true;
      };
      src.start();
    });
  }

  /** Barge-in: corta la voz casi de inmediato con una rampa corta para evitar "clicks". */
  stopVoice(immediate = false): void {
    const src = this.currentVoice as (AudioBufferSourceNode & { _markStopped?: () => void }) | null;
    if (!src) return;
    src._markStopped?.();
    const now = this.ctx.currentTime;
    const ramp = immediate ? 0.005 : 0.04;
    this.voiceGainNode.gain.cancelScheduledValues(now);
    this.voiceGainNode.gain.setValueAtTime(this.voiceGainNode.gain.value, now);
    this.voiceGainNode.gain.linearRampToValueAtTime(0, now + ramp);
    try {
      src.stop(now + ramp);
    } catch {
      /* ya detenido */
    }
    this.currentVoice = null;
  }

  /** Volumen objetivo de la voz (0–1); se aplica al siguiente clip y suaviza el actual. */
  setVoiceLevel(level: number): void {
    this.voiceLevel = Math.min(1, Math.max(0, level));
    const now = this.ctx.currentTime;
    this.voiceGainNode.gain.setTargetAtTime(this.voiceLevel, now, 0.5);
  }

  /** Ruido rosa generado localmente (sin descargar audio). */
  private pinkNoise(seconds = 10): AudioBuffer {
    const len = this.ctx.sampleRate * seconds;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buf;
  }

  async startAmbient(kind: Ambiente): Promise<void> {
    this.stopAmbient();
    if (kind === "ninguno") return;
    let buffer: AudioBuffer;
    if (kind === "ruido-rosa") {
      buffer = this.pinkNoise();
    } else {
      const res = await fetch("/audio/lluvia.mp3");
      if (!res.ok) {
        buffer = this.pinkNoise();
      } else {
        buffer = await this.decode(await res.arrayBuffer());
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.ambientGainNode);
    src.start();
    this.ambientSource = src;
  }

  setAmbientLevel(level: number, seconds = 2): void {
    this.ambientGainNode.gain.setTargetAtTime(Math.min(1, Math.max(0, level)), this.ctx.currentTime, seconds / 3);
  }

  stopAmbient(): void {
    try {
      this.ambientSource?.stop();
    } catch {
      /* ya detenido */
    }
    this.ambientSource = null;
  }

  async close(): Promise<void> {
    this.stopVoice(true);
    this.stopAmbient();
    await this.ctx.close();
  }
}
