/**
 * Zero-asset procedural Web Audio API synthesizer for the BURXK Hub.
 * Provides a subtle deep-space ambient drone pad + tactile sci-fi UI/arcade SFX.
 */

export interface AudioSettings {
  ambientEnabled: boolean;
  sfxEnabled: boolean;
  volume: number; // 0 to 1
}

const STORAGE_KEY = 'burxk_audio_settings_v1';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  ambientEnabled: false,
  sfxEnabled: true,
  volume: 0.45,
};

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      ambientEnabled: typeof parsed.ambientEnabled === 'boolean' ? parsed.ambientEnabled : false,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_AUDIO_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientRunning = false;
  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };

  public configure(next: AudioSettings): void {
    this.settings = { ...next };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next.volume * 0.7, this.ctx.currentTime, 0.08);
    }
    if (next.ambientEnabled) {
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.volume * 0.7;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.settings.ambientEnabled && !this.ambientRunning) {
      this.startAmbient();
    }
    return this.ctx;
  }

  private startAmbient(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || this.ambientRunning || ctx.state !== 'running') return;

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    droneGain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 1.4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, ctx.currentTime);
    filter.Q.setValueAtTime(1.8, ctx.currentTime);

    // Subtle slow breathing LFO on filter cutoff
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.09, ctx.currentTime);
    lfoGain.gain.setValueAtTime(95, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Deep space fifth pad (A1 + E2 + A2 slightly detuned)
    const freqs = [55, 82.41, 110.2];
    const oscs: OscillatorNode[] = freqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.detune.setValueAtTime((i - 1) * 6, ctx.currentTime);
      osc.connect(filter);
      osc.start();
      return osc;
    });

    filter.connect(droneGain);
    droneGain.connect(master);
    lfo.start();

    this.ambientGain = droneGain;
    this.ambientNodes = [...oscs, lfo, lfoGain, filter, droneGain];
    this.ambientRunning = true;
  }

  private stopAmbient(): void {
    if (!this.ambientRunning || !this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    try {
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(0.0001, now, 0.18);
    } catch {
      // Ignore fade errors
    }
    const nodes = this.ambientNodes;
    this.ambientNodes = [];
    this.ambientGain = null;
    this.ambientRunning = false;
    window.setTimeout(() => {
      for (const node of nodes) {
        try {
          if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
            (node as OscillatorNode).stop();
          }
          node.disconnect();
        } catch {
          // Already stopped
        }
      }
    }, 650);
  }

  private ensureSfxReady(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.settings.sfxEnabled || this.settings.volume <= 0.001) return null;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return null;
    return { ctx, out: this.masterGain };
  }

  public playClick(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playModal(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playWarp(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.45);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.78);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.4);
    filter.Q.setValueAtTime(2.5, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  public playScan(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.36);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playVote(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.08, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  public playAchievement(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const start = now + i * 0.068;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  public playLaser(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playExplosion(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.24);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playCrystal(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98, 2093].forEach((freq, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.095, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playCoin(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const start = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playRouletteTick(progress = 0): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq = 520 + (1 - Math.min(1, Math.max(0, progress))) * 340;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.028);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  public playReveal(rarity: 'common' | 'rare' | 'epic' | 'mythic'): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const chords: Record<'common' | 'rare' | 'epic' | 'mythic', number[]> = {
      common: [440, 554.37],
      rare: [523.25, 659.25, 783.99],
      epic: [440, 554.37, 659.25, 880, 1108.73],
      mythic: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98],
    };
    const notes = chords[rarity];
    const spacing = rarity === 'mythic' ? 0.055 : 0.06;
    const wave: OscillatorType = rarity === 'mythic' || rarity === 'epic' ? 'triangle' : 'sine';
    const amp = rarity === 'mythic' ? 0.13 : rarity === 'epic' ? 0.11 : 0.085;
    const dur = rarity === 'mythic' ? 0.65 : rarity === 'epic' ? 0.45 : 0.28;

    notes.forEach((freq, i) => {
      const start = now + i * spacing;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(amp, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  public playCapsuleCharge(): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 1.35);
    osc2.frequency.setValueAtTime(220, now);
    osc2.frequency.exponentialRampToValueAtTime(1040, now + 1.35);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 1.3);
    filter.Q.setValueAtTime(4.2, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 1.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.42);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.45);
    osc2.stop(now + 1.45);
  }

  public playCapsuleShatter(isRare: boolean): void {
    const ready = this.ensureSfxReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Deep impact thump
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(isRare ? 190 : 140, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    boomGain.gain.setValueAtTime(0.24, now);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    boom.connect(boomGain);
    boomGain.connect(out);
    boom.start(now);
    boom.stop(now + 0.4);

    // Crystal glass burst chimes
    const freqs = isRare ? [880, 1174.66, 1567.98, 2093, 2637] : [784, 1046.5, 1318.51];
    freqs.forEach((f, i) => {
      const start = now + i * 0.032;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isRare ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, start + 0.25);
      gain.gain.setValueAtTime(isRare ? 0.11 : 0.075, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (isRare ? 0.55 : 0.32));
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + (isRare ? 0.58 : 0.34));
    });
  }
}

export const soundEngine = new SoundEngine();
