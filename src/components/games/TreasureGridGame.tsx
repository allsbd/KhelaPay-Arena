import React, { useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { Gem, ShieldAlert, Play, Banknote } from 'lucide-react';

interface TreasureGridGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'cashed_out';
  }) => Promise<void>;
}

const GRID_SIZE = 25;

export const TreasureGridGame: React.FC<TreasureGridGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [mineCount, setMineCount] = useState<number>(4);
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'ENDED'>('READY');
  const [mines, setMines] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [hitMine, setHitMine] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const safePicks = revealed.size;
  const currentMultiplier =
    safePicks === 0
      ? 1
      : Number((1 + safePicks * (0.16 + mineCount * 0.045) * payoutScale).toFixed(2));

  const startRound = () => {
    soundFx.click();
    const chosen = new Set<number>();
    while (chosen.size < mineCount) {
      chosen.add(Math.floor(Math.random() * GRID_SIZE));
    }
    setMines(chosen);
    setRevealed(new Set());
    setHitMine(null);
    setPhase('PLAYING');
  };

  const revealTile = async (idx: number) => {
    if (phase !== 'PLAYING' || revealed.has(idx) || busy) return;
    if (mines.has(idx)) {
      soundFx.lose();
      setHitMine(idx);
      setPhase('ENDED');
      setBusy(true);
      try {
        await onFinishRound({
          payout: 0,
          score: safePicks * 60,
          outcome: 'loss'
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    soundFx.gem();
    const next = new Set(revealed);
    next.add(idx);
    setRevealed(next);

    if (next.size === GRID_SIZE - mineCount) {
      const mult = Number((1 + next.size * (0.16 + mineCount * 0.045) * payoutScale).toFixed(2));
      const payout = Number((stake * mult).toFixed(2));
      soundFx.win();
      setPhase('ENDED');
      setBusy(true);
      try {
        await onFinishRound({
          payout,
          score: next.size * 150,
          outcome: 'win'
        });
      } finally {
        setBusy(false);
      }
    }
  };

  const handleCashOut = async () => {
    if (phase !== 'PLAYING' || safePicks === 0 || busy) return;
    soundFx.win();
    const payout = Number((stake * currentMultiplier).toFixed(2));
    setPhase('ENDED');
    setBusy(true);
    try {
      await onFinishRound({
        payout,
        score: safePicks * 130 + mineCount * 40,
        outcome: 'cashed_out'
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[22px] p-2 bg-gradient-to-b from-amber-700/60 via-slate-800 to-slate-950 border-2 border-amber-500/40 shadow-2xl">
      <div className="rounded-[16px] bg-[radial-gradient(circle_at_top,#0f172a_0%,#090d16_85%)] border border-white/10 text-slate-100 overflow-hidden">
        <div className="px-5 py-3.5 bg-black/40 border-b border-amber-400/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-semibold text-amber-200">
              {lang === 'bn' ? 'এমারেল্ড ভল্ট গ্রিড' : 'Emerald Vault Grid'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400 font-bold tabular-nums">
              {currentMultiplier.toFixed(2)}x
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">
              {lang === 'bn' ? 'হ্যাজার্ড:' : 'Hazards:'}
            </span>
            {[3, 4, 6].map((cnt) => (
              <button
                key={cnt}
                disabled={phase === 'PLAYING'}
                onClick={() => setMineCount(cnt)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mineCount === cnt
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                } disabled:opacity-50`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 flex flex-col lg:flex-row gap-8 items-start">
          <div className="p-3 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-slate-700 shadow-inner grid grid-cols-5 gap-2.5 w-full max-w-sm mx-auto lg:mx-0">
            {Array.from({ length: GRID_SIZE }).map((_, idx) => {
              const isRevealed = revealed.has(idx);
              const isMine = mines.has(idx);
              const showEndMine = phase === 'ENDED' && isMine;
              const isExploded = hitMine === idx;

              return (
                <button
                  key={idx}
                  disabled={phase !== 'PLAYING' || isRevealed}
                  onClick={() => revealTile(idx)}
                  className={`aspect-square rounded-xl border-b-4 border flex items-center justify-center transition-all duration-150 ${
                    isExploded
                      ? 'bg-gradient-to-br from-rose-500 to-red-700 border-rose-300 border-b-rose-900 text-white shadow-[0_0_20px_rgba(244,63,94,0.6)]'
                      : showEndMine
                        ? 'bg-rose-950/90 border-rose-800 border-b-rose-950 text-rose-400'
                        : isRevealed
                          ? 'bg-gradient-to-br from-emerald-500/35 to-teal-900/60 border-emerald-400 border-b-emerald-800 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-b from-slate-700 to-slate-800 border-slate-600 border-b-slate-950 hover:from-slate-600 hover:to-slate-700 hover:border-amber-400/60 active:translate-y-0.5 cursor-pointer'
                  }`}
                >
                  {isRevealed && <Gem className="w-6 h-6 text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]" />}
                  {showEndMine && <ShieldAlert className="w-6 h-6" />}
                  {!isRevealed && !showEndMine && <span className="w-2 h-2 rounded-full bg-slate-500/50" />}
                </button>
              );
            })}
          </div>

        <div className="flex-1 w-full space-y-5">
          <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-slate-950/60 border border-slate-800">
            <div>
              <div className="text-xs text-slate-400">
                {lang === 'bn' ? 'সংগৃহীত এমারেল্ড' : 'Gems Found'}
              </div>
              <div className="text-xl font-mono font-bold tabular-nums mt-1">
                {safePicks} / {GRID_SIZE - mineCount}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">
                {lang === 'bn' ? 'সম্ভাব্য পেআউট' : 'Cashout Value'}
              </div>
              <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                ৳{(stake * currentMultiplier).toFixed(2)}
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {phase === 'ENDED' && hitMine !== null
              ? lang === 'bn'
                ? 'হ্যাজার্ড টাইল প্রকাশ হয়েছে! নতুন রাউন্ড খেলতে আবার শুরু করুন।'
                : 'Hazard triggered! Start a fresh board to play again.'
              : phase === 'ENDED'
              ? lang === 'bn'
                ? `সফলভাবে ৳${(stake * currentMultiplier).toFixed(2)} ক্যাশআউট সম্পন্ন হয়েছে!`
                : `Successfully cashed out ৳${(stake * currentMultiplier).toFixed(2)}!`
              : lang === 'bn'
              ? 'সুরক্ষিত এমারেল্ড টাইল খুলুন এবং যেকোনো সময় ক্যাশআউট করে জয় নিশ্চিত করুন।'
              : 'Uncover safe emerald crystals and click Cash Out whenever you want to lock your multiplier.'}
          </p>

          <div className="flex flex-wrap gap-3">
            {phase !== 'PLAYING' ? (
              <button
                onClick={startRound}
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                {phase === 'ENDED'
                  ? lang === 'bn'
                    ? 'আবার খেলুন'
                    : 'Play Again'
                  : lang === 'bn'
                  ? 'বোর্ড শুরু করুন'
                  : 'Start Board'}
              </button>
            ) : (
              <button
                onClick={handleCashOut}
                disabled={safePicks === 0 || busy}
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-40"
              >
                <Banknote className="w-4 h-4" />
                {lang === 'bn'
                  ? `ক্যাশআউট (৳${(stake * currentMultiplier).toFixed(2)})`
                  : `Cash Out (৳${(stake * currentMultiplier).toFixed(2)})`}
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
