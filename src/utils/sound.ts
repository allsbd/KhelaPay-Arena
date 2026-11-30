// Lightweight Web Audio API sound synthesizer for crisp game & UI feedback

const SOUND_STORAGE_KEY = 'kp_sound_enabled';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private _enabled = true;
  private listeners = new Set<(enabled: boolean) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
        if (stored === 'false') {
          this._enabled = false;
        }
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  get enabled(): boolean {
    return this._enabled;
  }

  set enabled(val: boolean) {
    this.setEnabled(val);
  }

  isEnabled(): boolean {
    return this._enabled;
  }

  setEnabled(val: boolean): void {
    const next = Boolean(val);
    if (this._enabled === next) return;
    this._enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
    }
    this.listeners.forEach((listener) => listener(next));
  }

  toggle(): boolean {
    const next = !this._enabled;
    this.setEnabled(next);
    return next;
  }

  subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private getCtx(): AudioContext | null {
    if (!this._enabled || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  /** Subtle chime for reward claims & tournament joins */
  ding() {
    this.playTone(880, 0.18, 'sine', 0.06, 0);
    this.playTone(1318.5, 0.24, 'sine', 0.035, 0.045);
  }

  click() {
    this.playTone(540, 0.05, 'triangle', 0.05);
  }

  /** Physical poker chip sound when selecting bet amount */
  chip() {
    this.playTone(720, 0.05, 'sine', 0.07, 0);
    this.playTone(1080, 0.07, 'triangle', 0.06, 0.035);
  }

  /** Cash register sound when stake is locked/deducted */
  cash() {
    this.playTone(987.77, 0.08, 'triangle', 0.07, 0);
    this.playTone(1318.51, 0.14, 'triangle', 0.08, 0.07);
  }

  card() {
    this.playTone(380, 0.07, 'sine', 0.06);
  }

  gem() {
    this.playTone(660, 0.09, 'sine', 0.06);
    this.playTone(880, 0.12, 'sine', 0.05, 0.05);
  }

  win() {
    this.playTone(523.25, 0.12, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.09, 0.18);
  }

  lose() {
    this.playTone(260, 0.14, 'sawtooth', 0.05, 0);
    this.playTone(190, 0.22, 'sawtooth', 0.05, 0.12);
  }
}

export const soundFx = new SoundEngine();
