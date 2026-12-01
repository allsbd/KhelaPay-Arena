import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import {
  Anchor,
  Compass,
  Crown,
  Flame,
  Gem,
  Hexagon,
  Play,
  RotateCcw,
  Shield,
  Zap
} from 'lucide-react';

interface MemoryFlipGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss';
  }) => Promise<void>;
}

interface TileCard {
  uid: number;
  pairId: number;
  flipped: boolean;
  matched: boolean;
}

const ICONS = [Gem, Crown, Zap, Shield, Flame, Compass, Anchor, Hexagon];

function buildShuffledDeck(): TileCard[] {
  const pairs: number[] = [];
  for (let i = 0; i < 8; i++) {
    pairs.push(i, i);
  }
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs.map((pairId, idx) => ({
    uid: idx,
    pairId,
    flipped: false,
    matched: false
  }));
}

export const MemoryFlipGame: React.FC<MemoryFlipGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'ENDED'>('READY');
  const [cards, setCards] = useState<TileCard[]>(() => buildShuffledDeck());
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastPayout, setLastPayout] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const scaleMult = (base: number) => Number((base * payoutScale).toFixed(2));
  const tierHigh = scaleMult(2.2);
  const tierMid = scaleMult(1.6);
  const tierLow = scaleMult(1.2);

  const startGame = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    soundFx.click();
    setCards(buildShuffledDeck());
    setSelected([]);
    setMoves(0);
    setStreak(0);
    setScore(0);
    setLocked(false);
    setLastPayout(0);
    setPhase('PLAYING');
  };

  const handleTileClick = async (idx: number) => {
    if (phase !== 'PLAYING' || locked || busy) return;
    const card = cards[idx];
    if (card.flipped || card.matched) return;

    soundFx.card();
    const updated = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextSelected = [...selected, idx];
    setCards(updated);
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      const [firstIdx, secondIdx] = nextSelected;
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (updated[firstIdx].pairId === updated[secondIdx].pairId) {
        soundFx.gem();
        const nextStreak = streak + 1;
        const gained = 140 + nextStreak * 35;
        const nextScore = score + gained;
        setStreak(nextStreak);
        setScore(nextScore);

        const matchedBoard = updated.map((c, i) =>
          i === firstIdx || i === secondIdx ? { ...c, matched: true } : c
        );
        setCards(matchedBoard);
        setSelected([]);

        if (matchedBoard.every((c) => c.matched)) {
          const moveBonus = Math.max(0, (22 - nextMoves) * 40);
          const finalScore = nextScore + moveBonus;
          setScore(finalScore);
          const mult =
            nextMoves <= 12
              ? tierHigh
              : nextMoves <= 16
              ? tierMid
              : nextMoves <= 20
              ? tierLow
              : 0;
          const payout = Number((stake * mult).toFixed(2));
          setLastPayout(payout);
          setPhase('ENDED');
          if (payout > 0) soundFx.win();
          else soundFx.lose();
          setBusy(true);
          try {
            await onFinishRound({
              payout,
              score: finalScore,
              outcome: payout > 0 ? 'win' : 'loss'
            });
          } finally {
            setBusy(false);
          }
        }
      } else {
        setStreak(0);
        setLocked(true);
        timerRef.current = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === firstIdx || i === secondIdx ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
          setLocked(false);
        }, 550);
      }
    }
  };

  return (
    <div className="rounded-[22px] p-2 bg-gradient-to-b from-indigo-900/80 via-slate-900 to-slate-950 border-2 border-indigo-400/35 shadow-xl">
      <div className="rounded-[16px] bg-[radial-gradient(ellipse_at_top,#1e1b4b_0%,#0f172a_75%)] border border-white/10 text-slate-100 overflow-hidden">
        <div className="px-5 py-3.5 bg-black/35 border-b border-indigo-400/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-semibold text-amber-200">
              {lang === 'bn' ? 'প্যাটার্ন মেমোরি ম্যাট্রিক্স' : 'Pattern Memory Matrix'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400 font-bold tabular-nums">
              {lang === 'bn' ? `স্কোর: ${score}` : `Score: ${score}`}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-300 tabular-nums">
            ≤12 {lang === 'bn' ? 'চাল' : 'moves'} = {tierHigh}x · ≤16 = {tierMid}x · ≤20 = {tierLow}x
          </div>
        </div>

        <div className="p-6 flex flex-col lg:flex-row gap-8 items-center lg:items-start">
          <div className="p-3 rounded-2xl bg-black/35 border border-indigo-400/25 grid grid-cols-4 gap-2.5 w-full max-w-[340px] shadow-inner">
            {cards.map((c, idx) => {
              const Icon = ICONS[c.pairId];
              const isOpen = c.flipped || c.matched;
              return (
                <button
                  key={c.uid}
                  type="button"
                  disabled={phase !== 'PLAYING' || isOpen || locked}
                  onClick={() => handleTileClick(idx)}
                  className={`aspect-square rounded-xl border border-b-4 flex items-center justify-center transition-all duration-150 ${
                    c.matched
                      ? 'bg-gradient-to-br from-emerald-500/35 to-teal-900/70 border-emerald-400 border-b-emerald-700 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
                      : isOpen
                        ? 'bg-gradient-to-br from-white via-[#fcfaf2] to-[#efeadd] border-amber-400 border-b-amber-600 text-slate-900 shadow-lg'
                        : 'bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 border-indigo-400/40 border-b-slate-950 hover:border-amber-400/70 cursor-pointer shadow-md'
                  }`}
                >
                  {isOpen ? (
                    <Icon className={`w-6 h-6 ${c.matched ? 'text-emerald-300' : 'text-amber-600'}`} />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-amber-300/40 bg-amber-300/10 flex items-center justify-center text-[9px] text-amber-300">
                      ◆
                    </span>
                  )}
                </button>
              );
            })}
          </div>

        <div className="flex-1 w-full space-y-5">
          <div className="grid grid-cols-3 gap-3 p-4 rounded-lg bg-slate-950/60 border border-slate-800">
            <div>
              <div className="text-xs text-slate-400">{lang === 'bn' ? 'মোট চাল' : 'Moves'}</div>
              <div className="text-xl font-mono font-bold tabular-nums mt-1">{moves}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">{lang === 'bn' ? 'জোড়া মিলেছে' : 'Pairs'}</div>
              <div className="text-xl font-mono font-bold tabular-nums text-emerald-400 mt-1">
                {cards.filter((c) => c.matched).length / 2} / 8
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">{lang === 'bn' ? 'স্ট্রিক' : 'Streak'}</div>
              <div className="text-xl font-mono font-bold tabular-nums text-amber-400 mt-1">
                {streak}x
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {phase === 'READY'
              ? lang === 'bn'
                ? '৪x৪ বোর্ডের সবগুলো ৮ জোড়া প্রতীক যত কম চালে সম্ভব মিলিয়ে নিন। ২০ বা তার কম চালে সম্পন্ন করলে নিশ্চিত পুরস্কার পাবেন!'
                : 'Uncover and match all 8 pairs on the 4x4 matrix in as few moves as possible. Complete in 20 moves or fewer to win a multiplier payout.'
              : phase === 'PLAYING'
              ? lang === 'bn'
                ? 'একই ধরনের দুটি টাইল নির্বাচন করুন। টানা সঠিক জোড়া মেলালে বোনাস স্কোর যোগ হবে।'
                : 'Select matching symbol pairs. Consecutive matches build bonus points.'
              : lang === 'bn'
              ? `ম্যাচ সম্পন্ন! ${moves} চালে শেষ হয়েছে — পেআউট: ৳${lastPayout.toFixed(2)}`
              : `Matrix cleared in ${moves} moves — Payout: ৳${lastPayout.toFixed(2)}`}
          </p>

          <div>
            {phase !== 'PLAYING' && (
              <button
                type="button"
                onClick={startGame}
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {phase === 'ENDED' ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {phase === 'ENDED'
                  ? lang === 'bn'
                    ? 'আবার খেলুন'
                    : 'Play Again'
                  : lang === 'bn'
                  ? 'বোর্ড শুরু করুন'
                  : 'Start Matrix'}
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
