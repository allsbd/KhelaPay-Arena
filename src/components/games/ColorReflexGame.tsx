import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { Play, RotateCcw, Timer } from 'lucide-react';

interface ColorReflexGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss';
  }) => Promise<void>;
}

interface ColorEntry {
  id: 'emerald' | 'crimson' | 'amber' | 'cobalt';
  labelEn: string;
  labelBn: string;
  textClass: string;
  btnClass: string;
}

const COLORS: ColorEntry[] = [
  {
    id: 'emerald',
    labelEn: 'EMERALD',
    labelBn: 'সবুজ',
    textClass: 'text-emerald-400',
    btnClass: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
  },
  {
    id: 'crimson',
    labelEn: 'CRIMSON',
    labelBn: 'লাল',
    textClass: 'text-rose-400',
    btnClass: 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white'
  },
  {
    id: 'amber',
    labelEn: 'AMBER',
    labelBn: 'হলুদ',
    textClass: 'text-amber-400',
    btnClass: 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950'
  },
  {
    id: 'cobalt',
    labelEn: 'COBALT',
    labelBn: 'নীল',
    textClass: 'text-sky-400',
    btnClass: 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
  }
];

interface PromptChallenge {
  word: ColorEntry;
  ink: ColorEntry;
}

function nextChallenge(): PromptChallenge {
  const word = COLORS[Math.floor(Math.random() * COLORS.length)];
  const ink = COLORS[Math.floor(Math.random() * COLORS.length)];
  return { word, ink };
}

export const ColorReflexGame: React.FC<ColorReflexGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'ENDED'>('READY');
  const [timeLeft, setTimeLeft] = useState(25);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [challenge, setChallenge] = useState<PromptChallenge>(() => nextChallenge());
  const [busy, setBusy] = useState(false);
  const scoreRef = useRef(0);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const highMult = Number((2.4 * payoutScale).toFixed(2));
  const midMult = Number((1.7 * payoutScale).toFixed(2));

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    if (timeLeft <= 0) {
      const finalScore = scoreRef.current;
      const mult = finalScore >= 900 ? highMult : finalScore >= 550 ? midMult : 0;
      const payout = Number((stake * mult).toFixed(2));
      setPhase('ENDED');
      if (payout > 0) soundFx.win();
      else soundFx.lose();
      setBusy(true);
      onFinishRound({
        payout,
        score: finalScore,
        outcome: payout > 0 ? 'win' : 'loss'
      }).finally(() => setBusy(false));
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, timeLeft, stake, highMult, midMult, onFinishRound]);

  const startGame = () => {
    soundFx.click();
    setScore(0);
    scoreRef.current = 0;
    setStreak(0);
    setTimeLeft(25);
    setChallenge(nextChallenge());
    setPhase('PLAYING');
  };

  const handlePick = (chosen: ColorEntry['id']) => {
    if (phase !== 'PLAYING') return;
    if (chosen === challenge.ink.id) {
      soundFx.gem();
      const nextStreak = streak + 1;
      const pts = 60 + Math.min(nextStreak, 6) * 15;
      setStreak(nextStreak);
      setScore((s) => s + pts);
    } else {
      soundFx.lose();
      setStreak(0);
      setScore((s) => Math.max(0, s - 40));
    }
    setChallenge(nextChallenge());
  };

  const achievedMult = score >= 900 ? highMult : score >= 550 ? midMult : 0;

  return (
    <div className="rounded-2xl border-2 border-slate-700/80 bg-gradient-to-b from-slate-900 via-[#0d1526] to-[#060b16] text-slate-100 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      <div className="px-5 py-3.5 bg-black/45 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-bold tracking-tight text-white">
            {lang === 'bn' ? 'ক্রোমা রিফ্লেক্স স্প্রিন্ট' : 'Chroma Reflex Sprint'}
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-emerald-400 font-bold tabular-nums">
            {lang === 'bn' ? `স্কোর: ${score}` : `Score: ${score}`}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums text-amber-300 px-3 py-1 rounded-lg bg-amber-500/10 border border-amber-400/25">
          <Timer className="w-4 h-4" />
          <span>{timeLeft}s</span>
        </div>
      </div>

      {phase === 'PLAYING' && (
        <div className="h-1.5 w-full bg-slate-950">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-1000"
            style={{ width: `${Math.max(0, (timeLeft / 25) * 100)}%` }}
          />
        </div>
      )}

      <div className="p-6 sm:p-8 space-y-6">
        {phase === 'READY' && (
          <div className="space-y-4 max-w-lg mx-auto text-center">
            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? `শব্দের অর্থ নয়, শব্দটি যে রঙের কালিতে লেখা হয়েছে সেই রঙের বাটনটি দ্রুত ট্যাপ করুন। ২৫ সেকেন্ডে ৫৫০+ স্কোরে ${midMult}x এবং ৯০০+ স্কোরে ${highMult}x জিতুন!`
                : `Tap the button matching the INK COLOR of the word (ignore what the word reads!). Reach 550+ in 25s for ${midMult}x or 900+ for ${highMult}x!`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mx-auto px-6 py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-b-4 border-emerald-800 hover:brightness-110 active:translate-y-0.5 text-slate-950 text-sm font-extrabold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              {lang === 'bn' ? '২৫ সেকেন্ড স্প্রিন্ট শুরু করুন' : 'Start 25s Reflex Sprint'}
            </button>
          </div>
        )}

        {phase === 'PLAYING' && (
          <div className="space-y-6 max-w-md mx-auto text-center">
            <div className="flex items-center justify-center gap-4 text-xs font-mono text-slate-400">
              <span className="px-2.5 py-1 rounded bg-white/5 border border-white/10">
                {lang === 'bn' ? `স্ট্রিক: ${streak}x` : `Streak: ${streak}x`}
              </span>
              <span className="text-emerald-400 font-semibold">
                {lang === 'bn' ? 'কালির রঙ বাছুন' : 'Pick INK Color'}
              </span>
            </div>

            <div className="py-10 px-6 rounded-2xl bg-[#040812] border-2 border-slate-700/80 shadow-[inset_0_4px_24px_rgba(0,0,0,0.85)]">
              <div className={`text-4xl sm:text-5xl font-display font-black tracking-wide drop-shadow-[0_0_16px_rgba(255,255,255,0.18)] ${challenge.ink.textClass}`}>
                {lang === 'bn' ? challenge.word.labelBn : challenge.word.labelEn}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handlePick(c.id)}
                  className={`py-4 px-5 rounded-xl border border-b-4 active:translate-y-0.5 font-display text-base font-extrabold transition-all cursor-pointer shadow-lg ${c.btnClass}`}
                >
                  {lang === 'bn' ? c.labelBn : c.labelEn}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'ENDED' && (
          <div className="space-y-4 max-w-lg mx-auto">
            <div className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">
                  {lang === 'bn' ? 'চূড়ান্ত স্কোর' : 'Final Score'}
                </div>
                <div className="text-2xl font-mono font-bold tabular-nums text-white mt-1">
                  {score}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">
                  {lang === 'bn' ? 'ফলাফল পেআউট' : 'Round Payout'}
                </div>
                <div
                  className={`text-2xl font-mono font-bold tabular-nums mt-1 ${
                    achievedMult > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  ৳{(stake * achievedMult).toFixed(2)}
                </div>
              </div>
            </div>

            {stake === 0 && (
              <button
                type="button"
                onClick={startGame}
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {lang === 'bn' ? 'আবার খেলুন' : 'Play Again'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
