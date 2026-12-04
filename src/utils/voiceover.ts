import { Language } from '../types';

const VOICE_STORAGE_KEY = 'kp_voiceover_enabled';

function normalizeTextForSpeech(text: string, lang: Language): string {
  if (lang === 'bn') {
    return text
      .replace(/৳\s*([০-৯0-9.,]+)/g, '$1 টাকা')
      .replace(/৳/g, 'টাকা ')
      .replace(/(\d+(?:\.\d+)?)x/gi, '$1 গুণ')
      .replace(/TrxID/gi, 'ট্রানজ্যাকশন আইডি')
      .replace(/2FA/gi, 'টু এফ এ')
      .replace(/২এফএ/g, 'টু এফ এ')
      .replace(/bKash/gi, 'বিকাশ')
      .replace(/Nagad/gi, 'নগদ')
      .replace(/Rocket/gi, 'রকেট')
      .replace(/—/g, ', ');
  }
  return text
    .replace(/৳\s*([0-9.,]+)/g, '$1 taka')
    .replace(/৳/g, 'taka ')
    .replace(/(\d+(?:\.\d+)?)x/gi, '$1 x')
    .replace(/TrxID/gi, 'Transaction I D')
    .replace(/2FA/gi, 'two F A')
    .replace(/—/g, ', ');
}

class VoiceoverEngine {
  private _enabled = true;
  private _speaking = false;
  private listeners = new Set<(enabled: boolean) => void>();
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private activeUtteranceId = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(VOICE_STORAGE_KEY);
        if (stored === 'false') {
          this._enabled = false;
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  isEnabled(): boolean {
    return this._enabled;
  }

  isSpeaking(): boolean {
    return this._speaking;
  }

  private setSpeaking(val: boolean) {
    if (this._speaking === val) return;
    this._speaking = val;
    this.speakingListeners.forEach((cb) => cb(val));
  }

  setEnabled(val: boolean) {
    const next = Boolean(val);
    if (this._enabled === next) return;
    this._enabled = next;
    if (!next) {
      this.stop();
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOICE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
    }
    this.listeners.forEach((cb) => cb(next));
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

  subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(listener);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  private pickVoice(lang: Language): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    if (lang === 'bn') {
      return (
        voices.find((v) => v.lang.toLowerCase() === 'bn-bd') ||
        voices.find((v) => v.lang.toLowerCase() === 'bn-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('bn')) ||
        null
      );
    }

    return (
      voices.find((v) => v.lang.toLowerCase() === 'en-us' && /natural|google|samantha|daniel|aria/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      null
    );
  }

  stop(): void {
    this.activeUtteranceId++;
    this.setSpeaking(false);
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
  }

  speak(
    rawText: string,
    lang: Language,
    callbacks?: {
      onEnd?: () => void;
    }
  ): void {
    this.stop();
    if (!this._enabled || !this.isSupported() || !rawText.trim()) {
      callbacks?.onEnd?.();
      return;
    }

    const utteranceId = this.activeUtteranceId;
    const cleanText = normalizeTextForSpeech(rawText, lang);

    try {
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      utter.rate = lang === 'bn' ? 0.94 : 0.98;
      utter.pitch = lang === 'bn' ? 1.05 : 1.03;
      utter.volume = 1.0;

      const preferred = this.pickVoice(lang);
      if (preferred) {
        utter.voice = preferred;
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this.activeUtteranceId === utteranceId) {
          this.setSpeaking(false);
          callbacks?.onEnd?.();
        }
      };

      utter.onstart = () => {
        if (this.activeUtteranceId === utteranceId) {
          this.setSpeaking(true);
        }
      };
      utter.onend = finish;
      utter.onerror = finish;

      window.speechSynthesis.speak(utter);
      this.setSpeaking(true);

      // Safety fallback in case browser speechSynthesis stalls without firing onend
      window.setTimeout(() => {
        if (this.activeUtteranceId === utteranceId && !settled) {
          finish();
        }
      }, 9500);
    } catch {
      this.setSpeaking(false);
      callbacks?.onEnd?.();
    }
  }
}

export const voiceover = new VoiceoverEngine();
