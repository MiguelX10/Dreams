"use client";

/**
 * Reproductor de la sesión (RF-13, RF-14, RF-22):
 * - Canal de voz (TTS) y canal de ambiente (ruido suave, lluvia u olas) generados localmente
 *   con Web Audio: sin descargar archivos y sin siseos agudos.
 * - Fade out gradual de la voz.
 * - Barge-in: `stopVoice()` corta la voz con una rampa de 40 ms (meta ≤ 300 ms, RNF-02).
 */
export type Ambiente = "ninguno" | "ruido-rosa" | "lluvia" | "olas";

/** Volumen del ambiente: bajo, para acompañar sin tapar la voz. */
const AMBIENT_LEVEL = 0.12;

export class SessionPlayer {
  private ctx: AudioContext;
  private voiceGainNode: GainNode;
  private ambientGainNode: GainNode;
  private master: GainNode;
  private currentVoice: AudioBufferSourceNode | null = null;
  private ambientNodes: AudioScheduledSourceNode[] = [];
  private voiceLevel = 1;

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.voiceGainNode = this.ctx.createGain();
    this.ambientGainNode = this.ctx.createGain();
    this.voiceGainNode.connect(this.master);
    this.ambientGainNode.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.ambientGainNode.gain.value = 0;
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

  /**
   * Ruido "café" (browniano): mucho más grave y cálido que el blanco o el rosa.
   * El búfer se cierra en bucle sin costura (mezcla del final con el inicio) para
   * que no se oiga un "clic" cada vez que se repite.
   */
  private brownNoise(seconds = 20): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const len = rate * seconds;
    const fade = Math.floor(rate * 0.5);
    const raw = new Float32Array(len + fade);
    let last = 0;
    for (let i = 0; i < raw.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      raw[i] = last * 3.5;
    }
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = raw[i];
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[i] = raw[i] * t + raw[len + i] * (1 - t);
    }
    return buf;
  }

  private loop(buffer: AudioBuffer): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    this.ambientNodes.push(src);
    return src;
  }

  private filter(type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    return f;
  }

  /** Oscilador lento que mueve una ganancia (para olas o variaciones de lluvia). */
  private swell(target: AudioParam, hz: number, depth: number): void {
    const lfo = this.ctx.createOscillator();
    const amount = this.ctx.createGain();
    lfo.frequency.value = hz;
    amount.gain.value = depth;
    lfo.connect(amount).connect(target);
    lfo.start();
    this.ambientNodes.push(lfo);
  }

  async startAmbient(kind: Ambiente): Promise<void> {
    this.stopAmbient();
    if (kind === "ninguno") return;
    const out = this.ambientGainNode;
    const noise = this.brownNoise();

    if (kind === "ruido-rosa") {
      // Ruido suave: café + filtro que quita el siseo.
      this.loop(noise).connect(this.filter("lowpass", 900)).connect(out);
    } else if (kind === "olas") {
      // Olas: rumor grave cuyo volumen sube y baja cada ~10 s.
      const g = this.ctx.createGain();
      g.gain.value = 0.6;
      this.loop(noise).connect(this.filter("lowpass", 650)).connect(g).connect(out);
      this.swell(g.gain, 0.1, 0.4);
    } else {
      // Lluvia: rumor grave + "gotas" (siseo filtrado y suave) que varía lentamente.
      const rumble = this.ctx.createGain();
      rumble.gain.value = 0.55;
      this.loop(noise).connect(this.filter("lowpass", 500)).connect(rumble).connect(out);

      const hiss = this.ctx.createGain();
      hiss.gain.value = 0.18;
      const white = this.ctx.createBuffer(1, this.ctx.sampleRate * 4, this.ctx.sampleRate);
      const d = white.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.loop(white).connect(this.filter("bandpass", 2500, 0.4)).connect(this.filter("lowpass", 5000)).connect(hiss).connect(out);
      this.swell(hiss.gain, 0.07, 0.06);
    }

    for (const n of this.ambientNodes) if (n instanceof AudioBufferSourceNode) n.start();
    // Entrada gradual (8 s) para que no sobresalte.
    const now = this.ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(AMBIENT_LEVEL, now + 8);
  }

  setAmbientLevel(level: number, seconds = 2): void {
    this.ambientGainNode.gain.setTargetAtTime(Math.min(1, Math.max(0, level)), this.ctx.currentTime, seconds / 3);
  }

  stopAmbient(): void {
    for (const n of this.ambientNodes) {
      try {
        n.stop();
        n.disconnect();
      } catch {
        /* ya detenido */
      }
    }
    this.ambientNodes = [];
  }

  async close(): Promise<void> {
    this.stopVoice(true);
    this.stopAmbient();
    await this.ctx.close();
  }
}
