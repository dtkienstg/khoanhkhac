import { AmbientSoundId } from "../types";

export interface AmbientSoundMeta {
  id: AmbientSoundId;
  name: string;
  subtitle: string;
}

export const AMBIENT_SOUNDS: AmbientSoundMeta[] = [
  { id: "off", name: "Yên tĩnh", subtitle: "Tắt âm thanh nền" },
  { id: "rain", name: "Mưa bên hiên", subtitle: "Tiếng mưa rơi êm dịu & giọt nước" },
  { id: "cafe", name: "Quán cà phê", subtitle: "Không gian ấm áp & đĩa than mộc" },
  { id: "night", name: "Gió đêm", subtitle: "Hơi thở gió nhẹ & chuông gió xa" },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private timers: number[] = [];
  private currentId: AmbientSoundId = "off";
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearNodes() {
    for (const id of this.timers) {
      window.clearInterval(id);
    }
    this.timers = [];
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, warmth: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + warmth * white) / (1 + warmth);
      data[i] = lastOut * 2.8;
    }
    return buffer;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public getCurrentId(): AmbientSoundId {
    return this.currentId;
  }

  public play(soundId: AmbientSoundId) {
    this.clearNodes();
    this.currentId = soundId;
    if (soundId === "off") return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (soundId === "rain") {
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.createNoiseBuffer(ctx, 4, 0.08);
      noiseSource.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = 1100;
      bandpass.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.value = 0.38;

      noiseSource.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.masterGain);
      noiseSource.start();
      this.activeNodes.push(noiseSource, bandpass, gain);

      // Gentle occasional droplet chime
      const dropletTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.currentId !== "rain") return;
        if (Math.random() > 0.55) return;
        const osc = this.ctx.createOscillator();
        const dropGain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        const freqs = [523.25, 659.25, 783.99, 880];
        osc.type = "sine";
        osc.frequency.setValueAtTime(
          freqs[Math.floor(Math.random() * freqs.length)],
          now
        );
        dropGain.gain.setValueAtTime(0.0001, now);
        dropGain.gain.exponentialRampToValueAtTime(0.035, now + 0.04);
        dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        osc.connect(dropGain);
        dropGain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.0);
      }, 1700);
      this.timers.push(dropletTimer);
      return;
    }

    if (soundId === "cafe") {
      // Warm vinyl texture + gentle major-7th electric piano drone
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.createNoiseBuffer(ctx, 4, 0.025);
      noiseSource.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 420;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.25;

      noiseSource.connect(lowpass);
      lowpass.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noiseSource.start();
      this.activeNodes.push(noiseSource, lowpass, noiseGain);

      const padNotes = [220, 277.18, 329.63, 415.3]; // A major 7 gentle hum
      for (const freq of padNotes) {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        oscGain.gain.value = 0.022;
        osc.connect(oscGain);
        oscGain.connect(this.masterGain);
        osc.start();
        this.activeNodes.push(osc, oscGain);
      }
      return;
    }

    if (soundId === "night") {
      // Slow modulated wind breath + soft pentatonic bell shimmer
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = this.createNoiseBuffer(ctx, 5, 0.03);
      noiseSource.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = ctx.createGain();
      gain.gain.value = 0.34;

      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noiseSource.start();
      lfo.start();
      this.activeNodes.push(noiseSource, filter, lfo, lfoGain, gain);

      const chimeTimer = window.setInterval(() => {
        if (!this.ctx || !this.masterGain || this.currentId !== "night") return;
        if (Math.random() > 0.6) return;
        const osc = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        const scale = [392.0, 440.0, 523.25, 587.33, 659.25];
        osc.type = "triangle";
        osc.frequency.setValueAtTime(
          scale[Math.floor(Math.random() * scale.length)],
          now
        );
        cGain.gain.setValueAtTime(0.0001, now);
        cGain.gain.exponentialRampToValueAtTime(0.03, now + 0.08);
        cGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        osc.connect(cGain);
        cGain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 2.0);
      }, 2400);
      this.timers.push(chimeTimer);
    }
  }

  public stop() {
    this.play("off");
  }
}

export const ambientAudio = new AmbientAudioEngine();
