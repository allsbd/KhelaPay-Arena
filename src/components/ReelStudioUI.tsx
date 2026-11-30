import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../types';
import { soundFx } from '../utils/sound';
import { voiceover } from '../utils/voiceover';
import { Battery, Mic, MicOff, Wifi } from 'lucide-react';

export const STEP_MIN_MS = 4500;

export function useReelPlayback({
  activeKey,
  steps,
  tip,
  lang
}: {
  activeKey: string;
  steps: string[];
  tip: string;
  lang: Language;
}) {
  const totalSteps = Math.max(1, steps.length);
  const [step, setStep] = useState<number>(0);
  const [subProgress, setSubProgress] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [finished, setFinished] = useState<boolean>(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(() => voiceover.isEnabled());
  const [soundOn, setSoundOn] = useState<boolean>(() => soundFx.isEnabled());
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const speechDoneRef = useRef<boolean>(true);
  const stepElapsedRef = useRef<number>(0);

  useEffect(() => {
    const unsubVoice = voiceover.subscribe(setVoiceOn);
    const unsubSpeak = voiceover.subscribeSpeaking(setIsSpeaking);
    const unsubSound = soundFx.subscribe(setSoundOn);
    return () => {
      unsubVoice();
      unsubSpeak();
      unsubSound();
      voiceover.stop();
    };
  }, []);

  // Reset when switching game or wallet mode
  useEffect(() => {
    voiceover.stop();
    setStep(0);
    setSubProgress(0);
    setFinished(false);
    setIsPlaying(true);
    stepElapsedRef.current = 0;
  }, [activeKey]);

  // Trigger voiceover for the current step when playing
  useEffect(() => {
    if (!isPlaying || finished) {
      voiceover.stop();
      return;
    }

    const line = steps[step] || '';
    const spokenText =
      step === totalSteps - 1 && tip
        ? `${line}. ${lang === 'bn' ? 'টিপস:' : 'Tip:'} ${tip}`
        : line;

    if (!voiceOn || !voiceover.isSupported() || !spokenText.trim()) {
      speechDoneRef.current = true;
      return;
    }

    speechDoneRef.current = false;
    voiceover.speak(spokenText, lang, {
      onEnd: () => {
        speechDoneRef.current = true;
      }
    });

    return () => {
      voiceover.stop();
    };
  }, [activeKey, step, isPlaying, finished, voiceOn, lang, steps, tip, totalSteps]);

  // Frame loop synchronized with step minimum duration + voiceover completion
  useEffect(() => {
    if (!isPlaying || finished) return;
    const tickMs = 50;
    const timer = window.setInterval(() => {
      stepElapsedRef.current += tickMs;
      const rawRatio = stepElapsedRef.current / STEP_MIN_MS;
      const canAdvance = rawRatio >= 1 && speechDoneRef.current;

      if (canAdvance || stepElapsedRef.current >= 10000) {
        if (step + 1 < totalSteps) {
          stepElapsedRef.current = 0;
          setSubProgress(0);
          setStep((prev) => prev + 1);
          soundFx.click();
        } else {
          setSubProgress(1);
          setFinished(true);
          setIsPlaying(false);
          soundFx.ding();
        }
      } else {
        // Hold gracefully around 94% if voiceover is still finishing
        const capped = rawRatio >= 0.94 && !speechDoneRef.current ? 0.94 : Math.min(0.99, rawRatio);
        setSubProgress(capped);
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, finished, step, totalSteps]);

  const goStep = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(totalSteps - 1, target));
      voiceover.stop();
      soundFx.click();
      stepElapsedRef.current = 0;
      setStep(clamped);
      setSubProgress(0);
      setFinished(false);
      setIsPlaying(true);
    },
    [totalSteps]
  );

  const handleReplay = useCallback(() => {
    voiceover.stop();
    soundFx.click();
    stepElapsedRef.current = 0;
    setStep(0);
    setSubProgress(0);
    setFinished(false);
    setIsPlaying(true);
  }, []);

  const togglePlayPause = useCallback(() => {
    soundFx.click();
    if (finished) {
      handleReplay();
      return;
    }
    setIsPlaying((prev) => {
      if (prev) voiceover.stop();
      return !prev;
    });
  }, [finished, handleReplay]);

  const toggleVoice = useCallback(() => {
    const next = voiceover.toggle();
    soundFx.click();
    if (!next) {
      speechDoneRef.current = true;
    }
  }, []);

  const toggleSound = useCallback(() => {
    const next = soundFx.toggle();
    if (next) soundFx.click();
  }, []);

  return {
    step,
    totalSteps,
    subProgress,
    isPlaying,
    finished,
    voiceOn,
    soundOn,
    isSpeaking,
    goStep,
    handleReplay,
    togglePlayPause,
    toggleVoice,
    toggleSound
  };
}

export const VoiceEqualizer: React.FC<{
  active: boolean;
  label: string;
}> = ({ active, label }) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 4), 160);
    return () => window.clearInterval(id);
  }, [active]);

  const frames = [
    [0.45, 0.95, 0.65, 1.0, 0.55],
    [0.85, 0.5, 1.0, 0.6, 0.9],
    [0.6, 1.0, 0.45, 0.85, 0.7],
    [0.95, 0.65, 0.85, 0.5, 1.0]
  ];
  const heights = active ? frames[tick] : [0.28, 0.28, 0.28, 0.28, 0.28];

  return (
    <div className="flex items-center gap-2 text-[11px] font-mono">
      <div className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
        {heights.map((scale, idx) => (
          <span
            key={idx}
            className={`w-[2.5px] h-full rounded-full origin-bottom transition-transform duration-150 ${
              active ? 'bg-emerald-400' : 'bg-slate-600'
            }`}
            style={{ transform: `scaleY(${scale})` }}
          />
        ))}
      </div>
      <span className={active ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
        {label}
      </span>
    </div>
  );
};

export const VoiceToggleButton: React.FC<{
  voiceOn: boolean;
  onToggle: () => void;
  labelOn: string;
  labelOff: string;
}> = ({ voiceOn, onToggle, labelOn, labelOff }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={voiceOn ? labelOff : labelOn}
    title={voiceOn ? labelOn : labelOff}
    className={`min-h-[38px] px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      voiceOn
        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
        : 'border-white/15 bg-white/5 text-slate-400 hover:bg-white/15'
    }`}
  >
    {voiceOn ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5" />}
    <span className="hidden xs:inline">{voiceOn ? labelOn : labelOff}</span>
  </button>
);

export const StudioPhoneTopBar: React.FC<{
  title: string;
  balanceText: string;
  elapsedSec: number;
  timeStr?: string;
}> = ({ title, balanceText, elapsedSec, timeStr = '07:40' }) => {
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  return (
    <div className="px-3.5 pt-2 pb-2 bg-slate-950/95 border-b border-white/10 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-300 relative">
        <span className="tabular-nums font-medium">{timeStr}</span>
        {/* Dynamic Island / Screen Capture Pill */}
        <div className="px-2.5 h-4 rounded-full bg-black border border-slate-800 flex items-center justify-center">
          <span className="text-[9px] font-mono text-rose-400 font-semibold tabular-nums">
            REC {mm}:{ss}
          </span>
        </div>
        <span className="flex items-center gap-1 text-slate-300">
          <Wifi className="w-3 h-3" />
          <Battery className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-white truncate max-w-[60%]">{title}</span>
        <span className="font-mono font-semibold text-emerald-400 tabular-nums">{balanceText}</span>
      </div>
    </div>
  );
};
