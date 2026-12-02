import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, RotateCcw } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface Mosaic2048GameProps {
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

type Board = number[][];

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const next = board.map((r) => [...r]);
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return next;
  const [rr, cc] = empties[Math.floor(Math.random() * empties.length)];
  next[rr][cc] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(emptyBoard()));
}

function slideRow(row: number[]): { row: number[]; gained: number; moved: boolean } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, gained, moved };
}

function rotateClockwise(b: Board): Board {
  const res = emptyBoard();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      res[c][3 - r] = b[r][c];
    }
  }
  return res;
}

function hasMoves(b: Board): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (b[r][c] === 0) return true;
      if (r < 3 && b[r][c] === b[r + 1][c]) return true;
      if (c < 3 && b[r][c] === b[r][c + 1]) return true;
    }
  }
  return false;
}

const TILE_COLORS: Record<number, string> = {
  0: 'bg-[#cdc1b4]/15 border border-white/5 text-transparent shadow-inner',
  2: 'bg-gradient-to-b from-[#eee4da] to-[#dfd3c3] text-[#776e65] border-b-4 border-[#c9bba9] shadow-md',
  4: 'bg-gradient-to-b from-[#ede0c8] to-[#decba8] text-[#776e65] border-b-4 border-[#c2ad87] shadow-md',
  8: 'bg-gradient-to-b from-[#f2b179] to-[#e59855] text-white border-b-4 border-[#c47633] shadow-md',
  16: 'bg-gradient-to-b from-[#f59563] to-[#e47840] text-white border-b-4 border-[#bd5823] shadow-md',
  32: 'bg-gradient-to-b from-[#f67c5f] to-[#e15c3c] text-white border-b-4 border-[#b53b1f] shadow-md',
  64: 'bg-gradient-to-b from-[#f65e3b] to-[#dc3f1c] text-white border-b-4 border-[#aa280b] shadow-md',
  128: 'bg-gradient-to-b from-[#edcf72] to-[#dfb73c] text-slate-950 border-b-4 border-[#b58e1c] shadow-lg',
  256: 'bg-gradient-to-b from-[#edcc61] to-[#dcaf22] text-slate-950 border-b-4 border-[#ad850c] shadow-lg',
  512: 'bg-gradient-to-b from-[#10b981] to-[#059669] text-white border-b-4 border-[#065f46] shadow-lg',
  1024: 'bg-gradient-to-b from-[#6366f1] to-[#4338ca] text-white border-b-4 border-[#312e81] shadow-lg',
  2048: 'bg-gradient-to-b from-[#fbbf24] to-[#d97706] text-slate-950 border-b-4 border-[#92400e] shadow-[0_0_24px_rgba(251,191,36,0.5)]'
};

export const Mosaic2048Game: React.FC<Mosaic2048GameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  userBalance,
  onFinishRound
}) => {
  const [board, setBoard] = useState<Board>(initBoard);
  const [score, setScore] = useState(0);
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const tier1 = Number((1.2 * payoutScale).toFixed(2));
  const tier2 = Number((1.6 * payoutScale).toFixed(2));
  const tier3 = Number((2.2 * payoutScale).toFixed(2));
  const multiplier = score >= 2500 ? tier3 : score >= 1200 ? tier2 : score >= 512 ? tier1 : 0;

  const finalize = useCallback(
    async (finalScore: number) => {
      if (ended || busy) return;
      setEnded(true);
      const mult = finalScore >= 2500 ? tier3 : finalScore >= 1200 ? tier2 : finalScore >= 512 ? tier1 : 0;
      const payout = Number((stake * mult).toFixed(2));
      if (payout > 0) soundFx.win();
      else soundFx.lose();

      setBusy(true);
      try {
        await onFinishRound({
          payout,
          score: finalScore,
          outcome: payout > 0 ? 'cashed_out' : 'loss'
        });
      } finally {
        setBusy(false);
      }
    },
    [ended, busy, stake, tier1, tier2, tier3, onFinishRound]
  );

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (ended || busy) return;
      let working = board.map((r) => [...r]);
      const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
      for (let i = 0; i < rotations; i++) working = rotateClockwise(working);

      let totalGain = 0;
      let anyMoved = false;
      const slid = working.map((row) => {
        const res = slideRow(row);
        totalGain += res.gained;
        if (res.moved) anyMoved = true;
        return res.row;
      });

      if (!anyMoved) return;
      soundFx.click();

      let restored = slid;
      for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateClockwise(restored);
      const nextBoard = addRandomTile(restored);
      const nextScore = score + totalGain;
      setBoard(nextBoard);
      setScore(nextScore);

      if (!hasMoves(nextBoard)) {
        finalize(nextScore);
      }
    },
    [board, score, ended, busy, finalize]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') move('left');
        if (e.key === 'ArrowRight') move('right');
        if (e.key === 'ArrowUp') move('up');
        if (e.key === 'ArrowDown') move('down');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const minDistance = 24;

    if (Math.max(absX, absY) > minDistance) {
      if (absX > absY) {
        if (dx > 0) move('right');
        else move('left');
      } else {
        if (dy > 0) move('down');
        else move('up');
      }
    }
    touchStartRef.current = null;
  };

  const restart = () => {
    soundFx.click();
    setBoard(initBoard());
    setScore(0);
    setEnded(false);
  };

  return (
    <div className="rounded-[24px] p-2.5 bg-gradient-to-b from-[#6e4220] via-[#4a2b13] to-[#2c1808] border-2 border-[#8c592f] shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      <div className="rounded-[18px] bg-gradient-to-b from-[#301e12] via-[#22150c] to-[#170e07] text-amber-50 overflow-hidden border border-amber-300/25">
        <div className="px-5 py-3.5 bg-black/35 border-b border-amber-400/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-bold text-amber-100">
              {lang === 'bn' ? 'টাইল ২০৪৮ ক্ল্যাশ' : 'Tile 2048 Clash'}
            </span>
            <span className="text-amber-500/40">·</span>
            <span className="font-mono tabular-nums text-emerald-400 font-bold">
              {lang === 'bn' ? `স্কোর: ${score}` : `Score: ${score}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs font-mono text-amber-200/75 tabular-nums">
              512+ = {tier1.toFixed(2)}x · 1200+ = {tier2.toFixed(2)}x · 2500+ = {tier3.toFixed(2)}x
            </div>
            <GameBalanceBadge balance={userBalance} lang={lang} />
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row gap-7 items-center lg:items-start">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="bg-[#9f8b78] p-3.5 rounded-2xl border-4 border-[#6c5846] shadow-[inset_0_4px_12px_rgba(0,0,0,0.35),0_12px_28px_rgba(0,0,0,0.45)] grid grid-cols-4 gap-2.5 w-full max-w-[340px] select-none touch-none"
          >
            {board.flat().map((val, idx) => (
              <div
                key={idx}
                className={`aspect-square rounded-xl flex items-center justify-center font-mono font-extrabold text-lg sm:text-xl tabular-nums transition-all duration-150 ${
                  val === 0
                    ? 'bg-[#b5a392]/70 border border-[#8e7a68]/50 text-transparent shadow-inner'
                    : TILE_COLORS[val] || 'bg-amber-400 text-slate-950 border-b-4 border-amber-700'
                }`}
              >
                {val > 0 ? val : ''}
              </div>
            ))}
          </div>

          <div className="flex-1 w-full space-y-5">
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-black/35 border border-amber-500/20 shadow-inner">
              <div>
                <div className="text-xs text-amber-200/75">
                  {lang === 'bn' ? 'বর্তমান মাল্টিপ্লায়ার' : 'Current Tier'}
                </div>
                <div className="text-xl font-mono font-bold text-amber-300 tabular-nums mt-1">
                  {multiplier.toFixed(2)}x
                </div>
              </div>
              <div>
                <div className="text-xs text-amber-200/75">
                  {lang === 'bn' ? 'অর্জিত পেআউট' : 'Earned Payout'}
                </div>
                <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  ৳{(stake * multiplier).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Tactile Hardwood D-pad Controls */}
            <div className="flex flex-col items-center sm:items-start gap-2.5">
              <div className="text-xs text-amber-100/75">
                {lang === 'bn' ? 'কিবোর্ড অ্যারো বা নিচের বাটন ব্যবহার করুন:' : 'Use arrow keys or touch controls:'}
              </div>
              <div className="grid grid-cols-3 gap-2 w-44 p-2 rounded-2xl bg-black/30 border border-amber-500/20">
                <div />
                <button
                  type="button"
                  onClick={() => move('up')}
                  aria-label="Move Up"
                  className="p-3 rounded-xl bg-[#e7dccb] hover:bg-amber-200 text-[#3c2717] border-b-4 border-[#b7a58e] active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  onClick={() => move('left')}
                  aria-label="Move Left"
                  className="p-3 rounded-xl bg-[#e7dccb] hover:bg-amber-200 text-[#3c2717] border-b-4 border-[#b7a58e] active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move('down')}
                  aria-label="Move Down"
                  className="p-3 rounded-xl bg-[#e7dccb] hover:bg-amber-200 text-[#3c2717] border-b-4 border-[#b7a58e] active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move('right')}
                  aria-label="Move Right"
                  className="p-3 rounded-xl bg-[#e7dccb] hover:bg-amber-200 text-[#3c2717] border-b-4 border-[#b7a58e] active:translate-y-0.5 flex items-center justify-center cursor-pointer shadow"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              {!ended ? (
                <button
                  type="button"
                  onClick={() => finalize(score)}
                  disabled={busy}
                  className="px-6 py-3 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 border-b-4 border-emerald-800 hover:brightness-110 text-white text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {lang === 'bn' ? 'স্কোর সাবমিট ও সেটল করুন' : 'Submit & Settle Score'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={restart}
                  disabled={busy}
                  className="px-6 py-3 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-4 border-amber-700 hover:brightness-105 disabled:opacity-50 text-stone-950 text-sm font-extrabold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  {lang === 'bn' ? 'নতুন ম্যাচ খেলুন' : 'Play Again'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
