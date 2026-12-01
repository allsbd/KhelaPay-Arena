import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { Play, RotateCcw, Timer } from 'lucide-react';

interface SpeedBlitzGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss';
  }) => Promise<void>;
}

interface Question {
  prompt: string;
  answer: number;
  options: number[];
}

function generateQuestion(level: number): Question {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * (level > 3 ? 3 : 2))];
  let a = Math.floor(Math.random() * (12 + level * 4)) + 3;
  let b = Math.floor(Math.random() * (10 + level * 2)) + 2;
  if (op === '×') {
    a = Math.floor(Math.random() * 12) + 2;
    b = Math.floor(Math.random() * 9) + 2;
  }
  const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const set = new Set<number>([ans]);
  while (set.size < 4) {
    const offset = Math.floor(Math.random() * 15) - 7;
    if (offset !== 0) set.add(ans + offset);
  }
  const options = Array.from(set).sort(() => Math.random() - 0.5);
  return { prompt: `${a} ${op} ${b} = ?`, answer: ans, options };
}

export const SpeedBlitzGame: React.FC<SpeedBlitzGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'ENDED'>('READY');
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [question, setQuestion] = useState<Question>(() => generateQuestion(1));
  const [busy, setBusy] = useState(false);
  const scoreRef = useRef(0);

  const tier1 = Number((1.8 * payoutScale).toFixed(2));
  const tier2 = Number((2.5 * payoutScale).toFixed(2));

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    if (timeLeft <= 0) {
      const finalScore = scoreRef.current;
      const mult = finalScore >= 1000 ? tier2 : finalScore >= 600 ? tier1 : 0;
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
  }, [phase, timeLeft, stake, tier1, tier2, onFinishRound]);

  const startGame = () => {
    soundFx.click();
    setScore(0);
    scoreRef.current = 0;
    setStreak(0);
    setTimeLeft(30);
    setQuestion(generateQuestion(1));
    setPhase('PLAYING');
  };

  const answerOption = (opt: number) => {
    if (phase !== 'PLAYING') return;
    if (opt === question.answer) {
      soundFx.gem();
      const nextStreak = streak + 1;
      const bonus = 80 + Math.min(nextStreak, 5) * 20;
      setStreak(nextStreak);
      setScore((s) => s + bonus);
      setQuestion(generateQuestion(Math.floor(nextStreak / 3) + 1));
    } else {
      soundFx.lose();
      setStreak(0);
      setScore((s) => Math.max(0, s - 30));
      setQuestion(generateQuestion(1));
    }
  };

  const targetMult = score >= 1000 ? tier2 : score >= 600 ? tier1 : 0;

  return (
    <div className="rounded-2xl border-2 border-slate-700/80 bg-gradient-to-b from-slate-900 via-[#0d1526] to-[#060b16] text-slate-100 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      <div className="px-5 py-3.5 bg-black/45 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-bold tracking-tight text-white">
            {lang === 'bn' ? 'স্পিড ম্যাথ ও লজিক ব্লিটজ' : 'Speed Math & Logic Blitz'}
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
            className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-1000"
            style={{ width: `${Math.max(0, (timeLeft / 30) * 100)}%` }}
          />
        </div>
      )}

      <div className="p-6 sm:p-8 space-y-6">
        {phase === 'READY' && (
          <div className="space-y-4 max-w-lg mx-auto text-center">
            <p className="text-sm text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? `৩০ সেকেন্ডের মধ্যে যত বেশি সম্ভব সঠিক উত্তর দিন। টানা সঠিক উত্তরে স্ট্রিক বোনাস বাড়বে। ৬০০+ স্কোরে ${tier1.toFixed(2)}x এবং ১০০০+ স্কোরে ${tier2.toFixed(2)}x পুরস্কার!`
                : `Answer as many arithmetic challenges as possible in 30 seconds. Consecutive hits build streak bonuses. Reach 600+ for ${tier1.toFixed(2)}x or 1000+ for ${tier2.toFixed(2)}x!`}
            </p>
            <button
              onClick={startGame}
              className="mx-auto px-6 py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-b-4 border-emerald-800 hover:brightness-110 active:translate-y-0.5 text-slate-950 text-sm font-extrabold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              {lang === 'bn' ? '৩০ সেকেন্ড চ্যালেঞ্জ শুরু করুন' : 'Start 30s Sprint'}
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
                {lang === 'bn' ? `টার্গেট: ৬০০+` : `Target: 600+`}
              </span>
            </div>

            <div className="py-8 px-6 rounded-2xl bg-[#040812] border-2 border-slate-700/80 shadow-[inset_0_4px_24px_rgba(0,0,0,0.85)]">
              <div className="text-3xl sm:text-4xl font-mono font-extrabold tracking-tight tabular-nums text-emerald-300 drop-shadow-[0_0_12px_rgba(16,185,129,0.25)]">
                {question.prompt}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              {question.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => answerOption(opt)}
                  className="py-4 px-5 rounded-xl bg-slate-800 hover:bg-emerald-600 border border-slate-600 border-b-4 border-b-slate-950 hover:border-emerald-400 active:translate-y-0.5 font-mono text-xl font-extrabold tabular-nums transition-all cursor-pointer shadow-lg"
                >
                  {opt}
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
                    targetMult > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  ৳{(stake * targetMult).toFixed(2)}
                </div>
              </div>
            </div>

            {stake === 0 && (
              <button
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
