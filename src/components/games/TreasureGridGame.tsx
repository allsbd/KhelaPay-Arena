import React, { useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { Gem, Play, Banknote } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface TreasureGridGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  userBalance?: number;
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
  userBalance,
  onFinishRound
}) => {
  const [mineCount, setMineCount] = useState<number>(4);
  const [phase, setPhase] = useState<'PLAYING' | 'ENDED'>('PLAYING');
  const [mines, setMines] = useState<Set<number>>(() => {
    const chosen = new Set<number>();
    while (chosen.size < 4) {
      chosen.add(Math.floor(Math.random() * GRID_SIZE));
    }
    return chosen;
  });
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [hitMine, setHitMine] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const safePicks = revealed.size;
  const currentMultiplier =
    safePicks === 0
      ? 1
      : Number((1 + safePicks * (0.16 + mineCount * 0.045) * payoutScale).toFixed(2));

  const changeMineCount = (cnt: number) => {
    if (revealed.size > 0) return;
    soundFx.click();
    setMineCount(cnt);
    const chosen = new Set<number>();
    while (chosen.size < cnt) {
      chosen.add(Math.floor(Math.random() * GRID_SIZE));
    }
    setMines(chosen);
  };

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
    <div className="rounded-[24px] p-2.5 bg-gradient-to-b from-[#8a5d29] via-[#3c2b17] to-[#1a130b] border-2 border-amber-500/45 shadow-[0_24px_60px_rgba(0,0,0,0.65)] relative">
      <span className="pointer-events-none hidden sm:block absolute top-3.5 left-3.5 w-2 h-2 rounded-full bg-amber-300/75" />
      <span className="pointer-events-none hidden sm:block absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-amber-300/75" />
      <span className="pointer-events-none hidden sm:block absolute bottom-3.5 left-3.5 w-2 h-2 rounded-full bg-amber-300/75" />
      <span className="pointer-events-none hidden sm:block absolute bottom-3.5 right-3.5 w-2 h-2 rounded-full bg-amber-300/75" />

      <div className="rounded-[18px] bg-[radial-gradient(ellipse_at_top,#1c1917_0%,#0c0a09_85%)] border border-amber-300/25 text-stone-100 overflow-hidden shadow-[inset_0_0_50px_rgba(0,0,0,0.65)]">
        <div className="px-5 py-3.5 bg-black/50 border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-emerald-400">
              <Gem className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-amber-100">
              {lang === 'bn' ? 'এমারেল্ড ভল্ট গ্রিড' : 'Emerald Vault Grid'}
            </span>
            <span className="text-amber-500/40">·</span>
            <span className="font-mono text-emerald-400 font-bold tabular-nums">
              {currentMultiplier.toFixed(2)}x
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GameBalanceBadge balance={userBalance} lang={lang} />
            <span className="text-xs text-stone-400">
              {lang === 'bn' ? 'হ্যাজার্ড:' : 'Hazards:'}
            </span>
            {[3, 4, 6].map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={revealed.size > 0}
                onClick={() => changeMineCount(cnt)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mineCount === cnt
                    ? 'bg-amber-400 text-stone-950 font-bold shadow'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700 border border-stone-700'
                } disabled:opacity-50`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row gap-7 items-center lg:items-start">
          <div className="p-3.5 rounded-2xl bg-gradient-to-b from-[#29221a] to-[#120f0c] border-2 border-amber-500/35 shadow-[inset_0_4px_16px_rgba(0,0,0,0.75)] grid grid-cols-5 gap-2.5 w-full max-w-[360px] mx-auto lg:mx-0">
            {Array.from({ length: GRID_SIZE }).map((_, idx) => {
              const isRevealed = revealed.has(idx);
              const isMine = mines.has(idx);
              const showEndMine = phase === 'ENDED' && isMine;
              const isExploded = hitMine === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'PLAYING' || isRevealed}
                  onClick={() => revealTile(idx)}
                  className={`aspect-square rounded-xl border border-b-4 flex items-center justify-center transition-all duration-150 ${
                    isExploded
                      ? 'bg-gradient-to-br from-rose-500 to-red-800 border-rose-300 border-b-rose-950 text-white shadow-[0_0_20px_rgba(244,63,94,0.55)]'
                      : showEndMine
                        ? 'bg-rose-950/90 border-rose-700/70 border-b-rose-950 text-rose-400'
                        : isRevealed
                          ? 'bg-gradient-to-br from-emerald-500/35 to-teal-950/80 border-emerald-400 border-b-emerald-800 text-emerald-300 shadow-[inset_0_1px_4px_rgba(167,243,208,0.3)]'
                          : 'bg-gradient-to-b from-[#3b332b] to-[#231e19] border-amber-200/20 border-b-black hover:from-[#4b4034] hover:to-[#2e261f] hover:border-amber-400/65 active:translate-y-0.5 cursor-pointer shadow-md'
                  }`}
                >
                  {isRevealed && (
                    <svg viewBox="0 0 40 40" className="w-7 h-7 drop-shadow-[0_2px_8px_rgba(52,211,153,0.75)]">
                      <polygon points="20,4 34,14 28,35 12,35 6,14" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.5" />
                      <polygon points="20,4 28,14 20,35 12,14" fill="#34d399" />
                      <polygon points="12,14 28,14 20,4" fill="#6ee7b7" />
                    </svg>
                  )}
                  {showEndMine && (
                    <svg viewBox="0 0 40 40" className="w-7 h-7 drop-shadow-[0_2px_6px_rgba(244,63,94,0.65)]">
                      <line x1="20" y1="5" x2="20" y2="35" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="5" y1="20" x2="35" y2="20" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="9" y1="9" x2="31" y2="31" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
                      <line x1="31" y1="9" x2="9" y2="31" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
                      <circle cx="20" cy="20" r="10" fill="#1e293b" stroke="#fda4af" strokeWidth="1.8" />
                      <circle cx="17" cy="17" r="2.5" fill="#f43f5e" />
                    </svg>
                  )}
                  {!isRevealed && !showEndMine && (
                    <span className="w-4 h-4 rotate-45 rounded-[3px] border border-amber-300/35 bg-gradient-to-br from-amber-500/15 to-black/45 shadow-inner" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 w-full space-y-5">
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-black/45 border border-amber-500/25 shadow-inner">
              <div>
                <div className="text-xs text-stone-400">
                  {lang === 'bn' ? 'সংগৃহীত এমারেল্ড' : 'Gems Found'}
                </div>
                <div className="text-xl font-mono font-bold tabular-nums text-amber-100 mt-1">
                  {safePicks} / {GRID_SIZE - mineCount}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-400">
                  {lang === 'bn' ? 'সম্ভাব্য পেআউট' : 'Cashout Value'}
                </div>
                <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  ৳{(stake * currentMultiplier).toFixed(2)}
                </div>
              </div>
            </div>

            <p className="text-sm text-stone-300 leading-relaxed">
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
                  type="button"
                  onClick={startRound}
                  disabled={busy}
                  className="px-5 py-3 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 border-b-4 border-emerald-800 hover:brightness-110 text-white text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer shadow-lg"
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
                  type="button"
                  onClick={handleCashOut}
                  disabled={safePicks === 0 || busy}
                  className="px-6 py-3 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-4 border-amber-700 hover:brightness-105 text-stone-950 text-sm font-extrabold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-40 cursor-pointer shadow-lg"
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
