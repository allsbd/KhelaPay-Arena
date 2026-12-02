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
import { GameBalanceBadge } from './GameBalanceBadge';

interface MemoryFlipGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  userBalance?: number;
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
  userBalance,
  onFinishRound
}) => {
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'ENDED'>('PLAYING');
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
    <div className="rounded-[24px] p-2.5 bg-gradient-to-b from-[#663b1c] via-[#3d210d] to-[#231205] border-2 border-[#8c5a2e] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
      <div className="rounded-[18px] bg-[radial-gradient(ellipse_at_top,#0f4c43_0%,#062624_80%)] border border-amber-300/30 text-slate-100 overflow-hidden shadow-[inset_0_0_55px_rgba(0,0,0,0.5)]">
        <div className="px-5 py-3.5 bg-black/40 border-b border-amber-300/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-bold text-amber-100">
              {lang === 'bn' ? 'প্যাটার্ন মেমোরি ম্যাট্রিক্স' : 'Pattern Memory Matrix'}
            </span>
            <span className="text-amber-300/40">·</span>
            <span className="font-mono text-emerald-300 font-bold tabular-nums">
              {lang === 'bn' ? `স্কোর: ${score}` : `Score: ${score}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs font-mono text-amber-100/80 tabular-nums">
              ≤12 {lang === 'bn' ? 'চাল' : 'moves'} = {tierHigh}x · ≤16 = {tierMid}x · ≤20 = {tierLow}x
            </div>
            <GameBalanceBadge balance={userBalance} lang={lang} />
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row gap-7 items-center lg:items-start">
          <div className="p-3.5 rounded-2xl bg-black/35 border border-amber-300/25 grid grid-cols-4 gap-2.5 w-full max-w-[350px] shadow-[inset_0_4px_14px_rgba(0,0,0,0.55)]">
            {cards.map((c, idx) => {
              const Icon = ICONS[c.pairId];
              const isOpen = c.flipped || c.matched;
              return (
                <button
                  key={c.uid}
                  type="button"
                  disabled={phase !== 'PLAYING' || isOpen || locked}
                  onClick={() => handleTileClick(idx)}
                  className={`aspect-square rounded-xl border border-b-4 p-1 flex items-center justify-center transition-all duration-150 ${
                    c.matched
                      ? 'bg-gradient-to-br from-emerald-500/35 to-teal-950/85 border-emerald-400 border-b-emerald-800 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                      : isOpen
                        ? 'bg-gradient-to-br from-[#ffffff] via-[#fcf7eb] to-[#eadfca] border-amber-300 border-b-amber-600 text-slate-900 shadow-lg'
                        : 'bg-gradient-to-br from-[#1b2b52] via-[#101c39] to-[#0a1226] border-amber-300/45 border-b-[#050914] hover:border-amber-300 cursor-pointer shadow-md active:translate-y-0.5'
                  }`}
                >
                  {isOpen ? (
                    <div
                      className={`w-full h-full rounded-lg border flex items-center justify-center ${
                        c.matched ? 'border-emerald-400/35 bg-emerald-950/30' : 'border-stone-300/75 bg-white/40'
                      }`}
                    >
                      <Icon className={`w-6 h-6 ${c.matched ? 'text-emerald-300' : 'text-amber-700'}`} />
                    </div>
                  ) : (
                    <div className="w-full h-full rounded-lg border border-amber-300/35 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.16)_1px,transparent_1px)] [background-size:6px_6px] flex items-center justify-center">
                      <span className="w-5 h-5 rounded-full border border-amber-300/55 bg-slate-950/60 flex items-center justify-center text-[10px] text-amber-300">
                        ◆
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 w-full space-y-5">
            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-black/40 border border-amber-300/20 shadow-inner">
              <div>
                <div className="text-xs text-emerald-100/70">{lang === 'bn' ? 'মোট চাল' : 'Moves'}</div>
                <div className="text-xl font-mono font-bold tabular-nums text-white mt-1">{moves}</div>
              </div>
              <div>
                <div className="text-xs text-emerald-100/70">{lang === 'bn' ? 'জোড়া মিলেছে' : 'Pairs'}</div>
                <div className="text-xl font-mono font-bold tabular-nums text-emerald-300 mt-1">
                  {cards.filter((c) => c.matched).length / 2} / 8
                </div>
              </div>
              <div>
                <div className="text-xs text-emerald-100/70">{lang === 'bn' ? 'স্ট্রিক' : 'Streak'}</div>
                <div className="text-xl font-mono font-bold tabular-nums text-amber-300 mt-1">
                  {streak}x
                </div>
              </div>
            </div>

            <p className="text-sm text-emerald-50/90 leading-relaxed">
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
                  className="px-6 py-3 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 border-b-4 border-amber-700 hover:brightness-105 text-slate-950 text-sm font-extrabold transition-all whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg"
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
