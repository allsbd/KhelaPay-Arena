import React, { useEffect, useMemo, useState } from 'react';
import { GameId, Language } from '../types';
import { useT } from '../i18n/translations';
import { soundFx } from '../utils/sound';
import {
  STEP_MIN_MS,
  StudioPhoneTopBar,
  VoiceEqualizer,
  VoiceToggleButton,
  useReelPlayback
} from './ReelStudioUI';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Gem,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Spade,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';

export interface ReelGameItem {
  id: GameId;
  name: string;
  meta: string;
  img?: string;
  tutorial: { steps: string[]; tip: string };
  inMaint?: boolean;
}

interface GameTutorialReelsProps {
  games: ReelGameItem[];
  initialGameId: GameId;
  lang: Language;
  onClose: () => void;
  onPlayGame: (gameId: GameId) => void;
}


const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72]
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72]
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72]
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72]
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75]
  ]
};

const MiniDiceSvg: React.FC<{ value: number; rolling?: boolean }> = ({ value, rolling }) => (
  <div
    className={`w-14 h-14 rounded-xl bg-white border-2 border-emerald-400/70 shadow-lg flex items-center justify-center transition-transform duration-150 ${
      rolling ? 'scale-90 rotate-12 opacity-90' : 'scale-100 rotate-0'
    }`}
  >
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {(PIP_POSITIONS[value] || PIP_POSITIONS[1]).map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9.5" fill="#064e3b" />
      ))}
    </svg>
  </div>
);

const TouchPointer: React.FC<{
  xPct: number;
  yPct: number;
  pressing: boolean;
}> = ({ xPct, yPct, pressing }) => (
  <div
    className="pointer-events-none absolute z-30 transition-all duration-300 ease-out"
    style={{
      left: `${xPct}%`,
      top: `${yPct}%`,
      transform: `translate(-50%, -50%) scale(${pressing ? 0.84 : 1})`
    }}
  >
    {/* Outer tap ripple */}
    <div
      className={`w-11 h-11 rounded-full border-2 border-white/80 bg-white/20 transition-all duration-300 ${
        pressing ? 'scale-110 opacity-100' : 'scale-75 opacity-0'
      }`}
    />
    {/* Finger touch disc */}
    <div
      className={`w-6 h-6 rounded-full border-2 border-white shadow-[0_2px_10px_rgba(0,0,0,0.45)] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-colors duration-150 ${
        pressing ? 'bg-emerald-400/90' : 'bg-white/75'
      }`}
    />
  </div>
);


const ReelScreenStage: React.FC<{
  gameId: GameId;
  gameName: string;
  step: number;
  subProgress: number;
  elapsedSec: number;
  lang: Language;
}> = ({ gameId, gameName, step, subProgress, elapsedSec, lang }) => {
  const isBn = lang === 'bn';
  const pressing = subProgress > 0.34 && subProgress < 0.56;
  const afterTap = subProgress >= 0.45;

  const renderGameBody = () => {
    switch (gameId) {
      case 'cards21': {
        const showThird = step > 1 || (step === 1 && afterTap);
        const dealerRevealed = step >= 3 && subProgress > 0.25;
        const pTotal = showThird ? 21 : 18;
        const dTotal = dealerRevealed ? 19 : 10;
        const winBanner = step === 3 && subProgress > 0.5;
        const cursor =
          step === 0
            ? { x: 50, y: 86 }
            : step === 1
            ? { x: 29, y: 86 }
            : step === 2
            ? { x: 71, y: 86 }
            : { x: 50, y: 54 };

        return (
          <div
            className="relative flex-1 p-3.5 flex flex-col justify-between text-white"
            style={{
              background: 'radial-gradient(circle at 50% 45%, #156e44 0%, #0b3b24 100%)'
            }}
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-100/80">
              <span>{isBn ? 'স্টেক: ৳১০০' : 'Stake: ৳100'}</span>
              <span>2.0x · 2.5x</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-100/80">
                <span>{isBn ? 'ডিলারের হাত' : 'DEALER'}</span>
                <span className="tabular-nums font-semibold">
                  {dealerRevealed ? dTotal : '10 + ?'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-12 h-16 rounded-lg bg-white text-slate-900 p-1.5 flex flex-col justify-between shadow-md">
                  <span className="text-[11px] font-bold leading-none">K</span>
                  <span className="text-lg text-center leading-none">♠</span>
                  <span className="text-[11px] font-bold leading-none self-end rotate-180">K</span>
                </div>
                {dealerRevealed ? (
                  <div className="w-12 h-16 rounded-lg bg-white text-rose-600 p-1.5 flex flex-col justify-between shadow-md transition-transform duration-300">
                    <span className="text-[11px] font-bold leading-none">9</span>
                    <span className="text-lg text-center leading-none">♥</span>
                    <span className="text-[11px] font-bold leading-none self-end rotate-180">9</span>
                  </div>
                ) : (
                  <div className="w-12 h-16 rounded-lg bg-slate-900 border-2 border-emerald-400/50 flex items-center justify-center shadow-md">
                    <Spade className="w-4 h-4 text-emerald-400" />
                  </div>
                )}
              </div>
            </div>

            <div className="text-center py-1">
              <div
                className={`text-xs font-mono font-semibold transition-all duration-300 ${
                  winBanner ? 'text-amber-300 scale-105' : 'text-emerald-100/90'
                }`}
              >
                {winBanner
                  ? isBn
                    ? 'জয়! +৳২৫০.০০ ওয়ালেটে যুক্ত হয়েছে'
                    : 'WIN! +৳250.00 CREDITED'
                  : step === 1 && afterTap
                  ? isBn
                    ? '৩♣ কার্ড যোগ হলো → মোট ২১!'
                    : 'Drew 3♣ → Total 21!'
                  : isBn
                  ? 'হিট বা স্ট্যান্ড বেছে নিন'
                  : 'Tap Hit or Stand'}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-100/80">
                <span>{isBn ? 'আপনার হাত' : 'YOUR HAND'}</span>
                <span className="text-white font-bold tabular-nums">{pTotal}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-12 h-16 rounded-lg bg-white text-slate-900 p-1.5 flex flex-col justify-between shadow-md">
                  <span className="text-[11px] font-bold leading-none">A</span>
                  <span className="text-lg text-center leading-none">♠</span>
                  <span className="text-[11px] font-bold leading-none self-end rotate-180">A</span>
                </div>
                <div className="w-12 h-16 rounded-lg bg-white text-rose-600 p-1.5 flex flex-col justify-between shadow-md">
                  <span className="text-[11px] font-bold leading-none">7</span>
                  <span className="text-lg text-center leading-none">♦</span>
                  <span className="text-[11px] font-bold leading-none self-end rotate-180">7</span>
                </div>
                <div
                  className={`w-12 h-16 rounded-lg bg-white text-slate-900 p-1.5 flex flex-col justify-between shadow-md ring-2 ring-emerald-400 transition-all duration-300 ${
                    showThird ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-3 scale-90'
                  }`}
                >
                  <span className="text-[11px] font-bold leading-none">3</span>
                  <span className="text-lg text-center leading-none">♣</span>
                  <span className="text-[11px] font-bold leading-none self-end rotate-180">3</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div
                className={`py-2.5 rounded-lg text-center text-xs font-semibold border transition-all duration-150 ${
                  step === 1 && pressing
                    ? 'scale-95 bg-emerald-400 border-white text-slate-950'
                    : step === 1
                    ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                    : 'bg-black/35 border-white/20 text-white'
                }`}
              >
                {isBn ? 'হিট (Hit)' : 'Hit'}
              </div>
              <div
                className={`py-2.5 rounded-lg text-center text-xs font-semibold border transition-all duration-150 ${
                  step === 2 && pressing
                    ? 'scale-95 bg-amber-300 border-white text-slate-950'
                    : step === 2
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-black/35 border-white/20 text-white'
                }`}
              >
                {isBn ? 'স্ট্যান্ড (Stand)' : 'Stand'}
              </div>
            </div>

            <TouchPointer xPct={cursor.x} yPct={cursor.y} pressing={pressing} />
          </div>
        );
      }

      case 'treasure_grid': {
        const revealedList =
          step === 0
            ? []
            : step === 1
            ? afterTap
              ? [6, 12, 8]
              : [6, 12]
            : [6, 12, 8, 17];
        const mineCell = step === 3 && afterTap ? 13 : -1;
        const mult =
          step === 0 ? '1.00x' : step === 1 ? (afterTap ? '2.02x' : '1.68x') : '2.36x';
        const cursor =
          step === 0
            ? { x: 50, y: 17 }
            : step === 1
            ? { x: 68, y: 38 }
            : step === 2
            ? { x: 50, y: 88 }
            : { x: 68, y: 52 };

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span className="text-slate-300">{isBn ? 'মাইন: ৪টি' : 'Mines: 4'}</span>
              <span className="text-emerald-400 font-bold tabular-nums">{mult}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 my-auto">
              {Array.from({ length: 25 }, (_, idx) => {
                const isGem = revealedList.includes(idx);
                const isMine = idx === mineCell;
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-lg border flex items-center justify-center transition-all duration-200 ${
                      isGem
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 scale-100'
                        : isMine
                        ? 'bg-rose-500/30 border-rose-500 text-rose-400 scale-105'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    {isGem && <Gem className="w-4 h-4" />}
                    {isMine && <ShieldAlert className="w-4 h-4" />}
                  </div>
                );
              })}
            </div>

            <div
              className={`py-2.5 rounded-lg text-center text-xs font-semibold transition-all duration-150 ${
                step === 2 && pressing
                  ? 'scale-95 bg-emerald-400 text-slate-950'
                  : step === 2
                  ? 'bg-emerald-500 text-slate-950'
                  : step === 3 && afterTap
                  ? 'bg-rose-950/70 border border-rose-700 text-rose-300'
                  : 'bg-slate-900 border border-slate-700 text-slate-200'
              }`}
            >
              {step === 2
                ? isBn
                  ? 'ক্যাশআউট · +৳২৩৬.০০'
                  : 'Cash Out · +৳236.00'
                : step === 3 && afterTap
                ? isBn
                  ? 'মাইন! রাউন্ড শেষ'
                  : 'Mine Hit — Round Over'
                : isBn
                ? 'ক্যাশআউট (Cash Out)'
                : 'Cash Out'}
            </div>

            <TouchPointer xPct={cursor.x} yPct={cursor.y} pressing={pressing} />
          </div>
        );
      }

      case 'mosaic_2048': {
        const boards: number[][] = [
          [4, 2, 0, 0, 8, 4, 2, 0, 16, 8, 0, 0, 32, 16, 4, 0],
          [64, 32, 16, 4, 32, 16, 8, 2, 8, 4, 2, 0, 4, 0, 0, 0],
          [512, 128, 32, 8, 64, 32, 16, 4, 16, 8, 4, 2, 4, 2, 0, 0],
          [1024, 256, 64, 16, 128, 64, 16, 4, 32, 8, 4, 2, 4, 2, 0, 0]
        ];
        const cells = boards[step] || boards[0];
        const scores = [120, 480, 1340, 2620];
        const swipeX = step === 0 ? 72 - subProgress * 38 : step === 1 ? 65 : 22;
        const swipeY = step === 1 ? 65 - subProgress * 32 : 42;

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span className="tabular-nums">
                {isBn ? 'স্কোর' : 'Score'}: {scores[step]}
              </span>
              <span className="text-emerald-400 font-semibold">
                {step >= 3 ? '2.2x' : step >= 2 ? '1.6x' : '1.2x'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 p-2 rounded-xl bg-slate-900 border border-slate-800 my-auto">
              {cells.map((v, i) => (
                <div
                  key={i}
                  className={`aspect-square rounded-md flex items-center justify-center font-mono text-xs font-bold tabular-nums transition-all duration-300 ${
                    v === 0
                      ? 'bg-slate-800/60 text-transparent'
                      : v >= 512
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : v >= 64
                      ? 'bg-amber-400 text-slate-950'
                      : v >= 16
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-100 text-slate-900'
                  } ${afterTap && i === 0 ? 'scale-105 ring-2 ring-white/70' : ''}`}
                >
                  {v || '.'}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono">
              <span className="text-slate-400">512+ · 1200+ · 2500+</span>
              <span className="text-emerald-400 font-semibold">
                {step >= 2 ? (isBn ? 'টার্গেট আনলক!' : 'Tier Unlocked!') : isBn ? 'স্লাইড' : 'Swipe'}
              </span>
            </div>

            <TouchPointer xPct={swipeX} yPct={swipeY} pressing={pressing} />
          </div>
        );
      }

      case 'speed_blitz': {
        const prompts = ['14 + 9 = ?', '18 × 4 = ?', '27 - 13 = ?', '16 × 6 = ?'];
        const choices = [
          ['21', '23', '25', '19'],
          ['64', '72', '76', '68'],
          ['14', '16', '12', '15'],
          ['86', '92', '96', '104']
        ];
        const correctIdx = [1, 1, 0, 2][step];
        const scores = [160, 420, 740, 1080];
        const timeRemaining = Math.max(2, Math.round(30 - (step * 7 + subProgress * 6)));

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-amber-400 font-semibold tabular-nums">{timeRemaining}s</span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {isBn ? 'স্কোর' : 'Score'}: {afterTap ? scores[step] + 140 : scores[step]}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${(timeRemaining / 30) * 100}%` }}
                />
              </div>
            </div>

            <div className="my-auto space-y-4">
              <div className="text-center space-y-1">
                <Calculator className="w-6 h-6 text-emerald-400 mx-auto" />
                <div className="font-mono text-2xl font-bold tracking-tight">
                  {prompts[step]}
                </div>
                <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
                  {afterTap
                    ? isBn
                      ? `+১৪০ পয়েন্ট · স্ট্রিক ${step + 3}x`
                      : `+140 pts · Streak ${step + 3}x`
                    : isBn
                    ? `স্ট্রিক: ${step + 2}x`
                    : `Streak: ${step + 2}x`}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {choices[step].map((c, idx) => {
                  const isTarget = idx === correctIdx;
                  return (
                    <div
                      key={c}
                      className={`py-3 rounded-lg border text-center font-mono text-sm font-bold transition-all duration-150 ${
                        isTarget && afterTap
                          ? 'bg-emerald-600 border-emerald-300 text-white scale-95'
                          : 'bg-slate-900 border-slate-800 text-slate-200'
                      }`}
                    >
                      {c}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="text-center text-[11px] font-mono text-slate-400">
              600+ = 1.8x · 1000+ = 2.5x
            </div>

            <TouchPointer
              xPct={correctIdx % 2 === 0 ? 30 : 70}
              yPct={correctIdx < 2 ? 57 : 71}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'memory_flip': {
        const baseMatched =
          step === 0 ? [] : step === 1 ? [0, 5] : step === 2 ? [0, 5, 2, 10, 3, 7] : Array.from({ length: 16 }, (_, i) => i);
        const firstNew = step === 0 ? 0 : step === 1 ? 2 : step === 2 ? 8 : -1;
        const secondNew = step === 0 ? 5 : step === 1 ? 10 : step === 2 ? 13 : -1;
        const openSet = new Set(baseMatched);
        if (firstNew >= 0 && subProgress > 0.15) openSet.add(firstNew);
        if (secondNew >= 0 && subProgress > 0.5) openSet.add(secondNew);

        const moves = [2, 6, 10, 12][step];

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span className="tabular-nums">{isBn ? 'চাল' : 'Moves'}: {moves}</span>
              <span className="text-emerald-400">≤12 = 2.2x</span>
            </div>

            <div className="grid grid-cols-4 gap-2 my-auto">
              {Array.from({ length: 16 }, (_, idx) => {
                const isOpen = openSet.has(idx);
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-lg border flex items-center justify-center transition-all duration-300 ${
                      isOpen
                        ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300 scale-100'
                        : 'bg-slate-900 border-slate-800 text-slate-600 scale-95'
                    }`}
                  >
                    {isOpen ? (
                      idx % 2 === 0 ? (
                        <Gem className="w-4 h-4" />
                      ) : (
                        <Crown className="w-4 h-4" />
                      )
                    ) : (
                      <span className="font-mono text-xs">?</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="text-center text-[11px] font-mono text-emerald-300">
              {step === 3
                ? isBn
                  ? '১২ চালে সব জোড়া মিলল · ২.২x জয়!'
                  : 'All 8 Pairs in 12 Moves · 2.2x!'
                : subProgress > 0.55
                ? isBn
                  ? 'জোড়া মিলেছে! +১৭৫ পয়েন্ট'
                  : 'Pair Matched! +175 pts'
                : isBn
                ? 'দুটি কার্ড উল্টে জোড়া মেলান'
                : 'Flip 2 cards to match'}
            </div>

            <TouchPointer
              xPct={subProgress < 0.45 ? 36 : 64}
              yPct={subProgress < 0.45 ? 40 : 62}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'dice_duel': {
        const rolling = step === 2 && subProgress < 0.45;
        const rollingValA = ((Math.floor(subProgress * 18) % 6) + 1);
        const rollingValB = (((Math.floor(subProgress * 18) + 3) % 6) + 1);
        const diceA = rolling ? rollingValA : step >= 2 ? 3 : 2;
        const diceB = rolling ? rollingValB : step >= 2 ? 4 : 5;
        const selectedZone = step === 0 && subProgress < 0.35 ? 'low' : 'seven';

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span>{isBn ? 'জোন নির্বাচন' : 'TARGET ZONE'}</span>
              <span className="text-emerald-400 font-semibold">Lucky 7 · 3.50x</span>
            </div>

            <div className="space-y-3 my-auto">
              <div className="flex items-center justify-center gap-4 py-2">
                <MiniDiceSvg value={diceA} rolling={rolling} />
                <MiniDiceSvg value={diceB} rolling={rolling} />
              </div>

              <div className="text-center text-xs font-mono font-semibold text-emerald-300">
                {step >= 2 && !rolling
                  ? isBn
                    ? 'যোগফল = ৭! লাকি ৭ জয় · +৳৩৫০.০০'
                    : 'Sum = 7! Lucky 7 Hit · +৳350.00'
                  : rolling
                  ? isBn
                    ? 'ছক্কা ঘুরছে...'
                    : 'Rolling twin dice...'
                  : isBn
                  ? 'ছক্কার যোগফলের জোন বেছে নিন'
                  : 'Select target sum zone'}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                {[
                  { id: 'low', label: 'Low 2–6', mult: '1.95x' },
                  { id: 'seven', label: 'Lucky 7', mult: '3.50x' },
                  { id: 'high', label: 'High 8–12', mult: '1.95x' }
                ].map((z) => (
                  <div
                    key={z.id}
                    className={`p-2 rounded-lg border text-center transition-colors ${
                      selectedZone === z.id
                        ? 'bg-emerald-600/30 border-emerald-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="font-semibold">{z.label}</div>
                    <div className="text-emerald-400">{z.mult}</div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className={`py-2.5 rounded-lg bg-emerald-600 text-center text-xs font-semibold flex items-center justify-center gap-1.5 transition-transform duration-150 ${
                step === 2 && pressing ? 'scale-95 bg-emerald-500' : ''
              }`}
            >
              <Dices className="w-4 h-4" />
              <span>{isBn ? 'ছক্কা ঘোরান' : 'Roll Dice'}</span>
            </div>

            <TouchPointer
              xPct={50}
              yPct={step <= 1 ? 70 : 88}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'color_reflex': {
        const words = [
          { text: isBn ? 'লাল' : 'CRIMSON', colorClass: 'text-emerald-400', target: 0 },
          { text: isBn ? 'নীল' : 'COBALT', colorClass: 'text-amber-400', target: 2 },
          { text: isBn ? 'সবুজ' : 'EMERALD', colorClass: 'text-rose-400', target: 1 },
          { text: isBn ? 'হলুদ' : 'AMBER', colorClass: 'text-sky-400', target: 3 }
        ];
        const current = words[step];
        const btnStyles = [
          { label: isBn ? 'সবুজ' : 'EMERALD', cls: 'bg-emerald-600 text-white' },
          { label: isBn ? 'লাল' : 'CRIMSON', cls: 'bg-rose-600 text-white' },
          { label: isBn ? 'হলুদ' : 'AMBER', cls: 'bg-amber-500 text-slate-950' },
          { label: isBn ? 'নীল' : 'COBALT', cls: 'bg-sky-600 text-white' }
        ];
        const timeRem = Math.max(2, Math.round(25 - (step * 6 + subProgress * 5)));

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-amber-400 font-semibold tabular-nums">{timeRem}s</span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {isBn ? 'স্কোর' : 'Score'}: {[180, 420, 650, 940][step]}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${(timeRem / 25) * 100}%` }}
                />
              </div>
            </div>

            <div className="my-auto space-y-5 text-center">
              <div className="text-[11px] font-mono text-slate-400">
                {isBn ? 'লেখার কালির রঙ বেছে নিন' : 'TAP THE INK COLOR'}
              </div>
              <div className={`font-display text-3xl font-extrabold tracking-wide ${current.colorClass}`}>
                {current.text}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {btnStyles.map((b, idx) => (
                  <div
                    key={b.label}
                    className={`py-2.5 rounded-lg text-xs font-bold transition-transform duration-150 ${b.cls} ${
                      idx === current.target && afterTap ? 'ring-2 ring-white scale-95' : ''
                    }`}
                  >
                    {b.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center text-[11px] font-mono text-slate-400">
              550+ = 1.7x · 900+ = 2.4x
            </div>

            <TouchPointer
              xPct={current.target % 2 === 0 ? 30 : 70}
              yPct={current.target < 2 ? 59 : 71}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'ludo_arena': {
        const tokenLeft =
          step === 0 ? '18%' : step === 1 ? '46%' : step === 2 ? '46%' : '45%';
        const tokenTop =
          step === 0
            ? '74%'
            : step === 1
            ? `${76 - subProgress * 22}%`
            : step === 2
            ? `${50 - subProgress * 28}%`
            : '45%';

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span>{isBn ? 'রয়্যাল লুডু' : 'ROYAL LUDO'}</span>
              <span className="text-emerald-400">2.2x – 2.8x</span>
            </div>

            <div className="aspect-square w-full max-w-[220px] mx-auto rounded-xl bg-slate-900 border border-slate-700 p-2 grid grid-cols-5 grid-rows-5 gap-1 my-auto relative">
              <div className="col-span-2 row-span-2 rounded-md bg-rose-600/30 border border-rose-500/60 flex items-center justify-center">
                <div className="w-4 h-4 rounded-full bg-rose-400 shadow-inner" />
              </div>
              <div className="bg-slate-800 rounded-sm flex items-center justify-center text-[10px]">★</div>
              <div className="col-span-2 row-span-2 rounded-md bg-amber-500/30 border border-amber-400/60 flex items-center justify-center">
                {!(step === 2 && afterTap) && (
                  <div className="w-4 h-4 rounded-full bg-amber-400 shadow-inner" />
                )}
              </div>

              <div className="bg-slate-800 rounded-sm" />
              <div className="bg-slate-800 rounded-sm" />
              <div className="bg-emerald-500/35 border border-emerald-400 rounded-sm flex items-center justify-center">
                <Crown className="w-3.5 h-3.5 text-emerald-300" />
              </div>
              <div className="bg-slate-800 rounded-sm" />
              <div className="bg-slate-800 rounded-sm flex items-center justify-center text-[10px]">★</div>

              <div className="col-span-2 row-span-2 rounded-md bg-emerald-600/30 border border-emerald-400/60 flex items-center justify-center" />
              <div className="bg-slate-800 rounded-sm flex items-center justify-center text-[10px]">★</div>
              <div className="col-span-2 row-span-2 rounded-md bg-sky-600/30 border border-sky-500/60 flex items-center justify-center" />

              <div
                className="absolute w-5 h-5 rounded-full bg-emerald-400 border-2 border-white shadow-lg transition-all duration-300"
                style={{ left: tokenLeft, top: tokenTop }}
              />
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono">
              <span>{isBn ? 'ছক্কা' : 'Dice'}: {step === 1 ? '6' : step === 2 ? '4' : '5'}</span>
              <span className="text-emerald-400 font-semibold">
                {step === 2 && afterTap
                  ? isBn
                    ? 'গুটি কাটা · বোনাস চাল!'
                    : 'Captured · Bonus Roll!'
                  : step === 3
                  ? isBn
                    ? 'হোম জয় · ২.৮x!'
                    : 'Home Win · 2.8x!'
                  : isBn
                  ? '৬ তুলে শুরু করুন'
                  : 'Roll 6 to Deploy'}
              </span>
            </div>

            <TouchPointer
              xPct={step === 0 ? 50 : 48}
              yPct={step === 0 ? 86 : 62}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'sholo_guti': {
        const cy =
          step === 0
            ? 140 - (afterTap ? 20 : 0)
            : step === 1
            ? 140 - subProgress * 60
            : 80 - subProgress * 40;
        const bot1Gone = step > 1 || (step === 1 && afterTap);
        const bot2Gone = step > 2 || (step === 2 && afterTap);

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span className="text-emerald-400">{isBn ? 'আপনি: ১৬' : 'You: 16'}</span>
              <span className="text-rose-400 tabular-nums">
                {isBn ? 'বট' : 'Bot'}: {step === 0 ? 16 : bot2Gone ? 14 : bot1Gone ? 15 : 16}
              </span>
            </div>

            <div className="my-auto flex items-center justify-center">
              <svg viewBox="0 0 200 200" className="w-52 h-52">
                {[40, 80, 120, 160].map((pos) => (
                  <g key={pos}>
                    <line x1="40" y1={pos} x2="160" y2={pos} stroke="#334155" strokeWidth="2" />
                    <line x1={pos} y1="40" x2={pos} y2="160" stroke="#334155" strokeWidth="2" />
                  </g>
                ))}
                <line x1="40" y1="40" x2="160" y2="160" stroke="#334155" strokeWidth="2" />
                <line x1="160" y1="40" x2="40" y2="160" stroke="#334155" strokeWidth="2" />

                <circle
                  cx="100"
                  cy="100"
                  r="8"
                  fill="#fb7185"
                  opacity={bot1Gone ? 0.15 : 1}
                />
                <circle
                  cx="100"
                  cy="60"
                  r="8"
                  fill="#fb7185"
                  opacity={bot2Gone ? 0.15 : 1}
                />
                <circle cx="60" cy="40" r="8" fill="#fb7185" />
                <circle cx="140" cy="40" r="8" fill="#fb7185" />

                <circle
                  cx="100"
                  cy={cy}
                  r="9.5"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <circle cx="60" cy="160" r="8" fill="#10b981" />
                <circle cx="140" cy="160" r="8" fill="#10b981" />
              </svg>
            </div>

            <div className="text-center text-xs font-mono text-emerald-300">
              {step >= 1
                ? isBn
                  ? 'চেইন জাম্পে গুটি কাটা · ২.৪x'
                  : 'Chain Jump Capture · 2.4x'
                : isBn
                ? 'গুটি সিলেক্ট করে এগোন'
                : 'Select bead & slide'}
            </div>

            <TouchPointer
              xPct={50}
              yPct={step === 0 ? 64 : step === 1 ? 48 : 34}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'carrom_clash': {
        const strikerLeft =
          step === 0 ? 38 + subProgress * 16 : step >= 2 ? 54 + subProgress * 8 : 54;
        const strikerTop =
          step >= 2 ? Math.max(24, 78 - subProgress * 46) : 78;
        const whiteLeft = step >= 2 ? Math.min(88, 62 + subProgress * 28) : 62;
        const whiteTop = step >= 2 ? Math.max(10, 34 - subProgress * 24) : 34;
        const queenPocketed = step === 3 && afterTap;

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span>{isBn ? 'সাদা গুটি: ৫' : 'White: 5'}</span>
              <span className="text-emerald-400">
                {queenPocketed ? 'Queen Covered · 2.3x' : '20s Shot Timer'}
              </span>
            </div>

            <div className="aspect-square w-full max-w-[220px] mx-auto rounded-2xl bg-[#f3d9b1] border-8 border-[#5a3216] relative my-auto overflow-hidden shadow-lg">
              <div className="w-5 h-5 rounded-full bg-slate-950 absolute top-1.5 left-1.5" />
              <div className="w-5 h-5 rounded-full bg-slate-950 absolute top-1.5 right-1.5" />
              <div className="w-5 h-5 rounded-full bg-slate-950 absolute bottom-1.5 left-1.5" />
              <div className="w-5 h-5 rounded-full bg-slate-950 absolute bottom-1.5 right-1.5" />

              <div className="w-16 h-16 rounded-full border-2 border-rose-700/40 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              {/* Baseline bar */}
              <div className="h-1 w-32 bg-rose-900/30 rounded-full absolute bottom-7 left-1/2 -translate-x-1/2" />

              {!queenPocketed && (
                <div className="w-4 h-4 rounded-full bg-rose-600 border border-rose-900 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              )}

              {!(step >= 2 && subProgress > 0.85) && (
                <div
                  className="w-4 h-4 rounded-full bg-white border border-slate-400 absolute -translate-x-1/2 -translate-y-1/2 shadow-sm transition-all duration-150"
                  style={{ left: `${whiteLeft}%`, top: `${whiteTop}%` }}
                />
              )}

              {step === 1 && (
                <div
                  className="w-0.5 h-24 bg-emerald-600/85 absolute left-[54%] bottom-[22%] origin-bottom"
                  style={{ transform: 'rotate(16deg)' }}
                />
              )}

              <div
                className="w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-900 absolute -translate-x-1/2 -translate-y-1/2 shadow-md transition-all duration-150"
                style={{ left: `${strikerLeft}%`, top: `${strikerTop}%` }}
              />
            </div>

            <div className="text-center text-xs font-mono text-emerald-300">
              {step === 0
                ? isBn
                  ? 'বেজলাইনে স্ট্রাইকার সরান'
                  : 'Slide striker on baseline'
                : step === 1
                ? isBn
                  ? 'লক্ষ্য ঠিক করে ছেড়ে দিন'
                  : 'Drag aim & release'
                : isBn
                ? 'পকেটে সাদা গুটি ও কুইন · ২.৩x'
                : 'Pocket Whites + Queen · 2.3x'}
            </div>

            <TouchPointer
              xPct={step === 0 ? 48 : 54}
              yPct={step === 0 ? 64 : 60}
              pressing={pressing}
            />
          </div>
        );
      }

      case 'snakes_ladders': {
        const playerSq =
          step === 0
            ? afterTap
              ? 4
              : 1
            : step === 1
            ? afterTap
              ? 25
              : 4
            : step === 2
            ? 69
            : afterTap
            ? 100
            : 96;

        return (
          <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
            <div className="flex items-center justify-between text-xs font-mono border-b border-slate-800 pb-2">
              <span className="text-emerald-400 tabular-nums">
                {isBn ? `আপনি: ঘর ${playerSq}` : `You: Sq ${playerSq}`}
              </span>
              <span>{isBn ? 'লক্ষ্য: ১০০' : 'Goal: 100'}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 p-2 rounded-xl bg-slate-900 border border-slate-800 my-auto">
              {[100, 99, 96, 92, 69, 63, 53, 46, 33, 25, 18, 13, 5, 4, 1].map((sq) => {
                const isHere = sq === playerSq;
                const isLadder = sq === 4 || sq === 13 || sq === 25;
                const isSnake = sq === 99 || sq === 53;
                return (
                  <div
                    key={sq}
                    className={`aspect-square rounded-md border flex items-center justify-center font-mono text-[11px] font-bold transition-all duration-300 ${
                      isHere
                        ? 'bg-emerald-500 border-white text-slate-950 scale-105 shadow-md'
                        : isLadder
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                        : isSnake
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                        : 'bg-slate-800/70 border-slate-700 text-slate-400'
                    }`}
                  >
                    {sq}
                  </div>
                );
              })}
            </div>

            <div
              className={`py-2.5 rounded-lg bg-emerald-600 text-center text-xs font-semibold flex items-center justify-center gap-1.5 transition-transform duration-150 ${
                pressing ? 'scale-95 bg-emerald-500' : ''
              }`}
            >
              <Dices className="w-4 h-4" />
              <span>
                {playerSq === 100
                  ? isBn
                    ? '১০০ ঘরে পৌঁছে ২.০x জয়!'
                    : 'Square 100 · 2.0x Win!'
                  : step === 1 && afterTap
                  ? isBn
                    ? 'মই বেয়ে ২৫ ঘরে!'
                    : 'Climbed Ladder to 25!'
                  : isBn
                  ? 'ছক্কা ঘুরিয়ে এগোন'
                  : 'Roll Dice to Advance'}
              </span>
            </div>

            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'rummy': {
        const isDeclared = step >= 2;
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-emerald-950/70">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200">
              <span>{isBn ? '১৩ কার্ড রামি' : '13-Card Rummy'}</span>
              <span className="text-amber-300 font-bold">{isBn ? 'জোকার: 7' : 'Joker: 7'}</span>
            </div>

            <div className="space-y-2.5">
              <div className="p-2 rounded-lg bg-black/30 border border-emerald-400/30">
                <div className="text-[10px] font-mono text-emerald-300 mb-1.5">
                  {isBn ? 'পিওর সিকোয়েন্স ✓' : 'Pure Sequence ✓'}
                </div>
                <div className="flex gap-1.5 justify-center">
                  {['4♠', '5♠', '6♠'].map((lbl) => (
                    <div
                      key={lbl}
                      className="w-10 h-14 rounded-lg bg-white text-slate-900 border border-slate-300 font-mono text-xs font-extrabold flex items-center justify-center shadow"
                    >
                      {lbl}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-2 rounded-lg bg-black/30 border border-amber-400/30">
                <div className="text-[10px] font-mono text-amber-300 mb-1.5">
                  {isDeclared ? (isBn ? 'সেট পূর্ণ · ডিক্লেয়ার!' : 'Set Locked · Declare!') : isBn ? 'সেট গঠন' : 'Form Set'}
                </div>
                <div className="flex gap-1.5 justify-center">
                  {['K♥', 'K♦', step >= 1 ? 'K♣' : '7♠'].map((lbl, idx) => (
                    <div
                      key={idx}
                      className="w-10 h-14 rounded-lg bg-white text-rose-600 border border-slate-300 font-mono text-xs font-extrabold flex items-center justify-center shadow"
                    >
                      {lbl}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {isDeclared ? (isBn ? 'রামি ডিক্লেয়ার · ২.৪x জয়!' : 'Rummy Declared · 2.4x Win!') : isBn ? 'ডেক থেকে তাস টানুন' : 'Draw & Meld'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'teen_patti': {
        const revealed = step >= 1;
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-rose-950/70">
            <div className="flex items-center justify-between text-[11px] font-mono text-amber-200">
              <span>{isBn ? 'তিন পাত্তি' : 'Teen Patti'}</span>
              <span className="text-amber-300 font-bold">POT {step >= 2 ? '8x' : '3x'}</span>
            </div>

            <div className="flex justify-center gap-2 my-4">
              {['A♠', 'A♥', 'A♦'].map((c, idx) => (
                <div
                  key={idx}
                  className={`w-12 h-16 rounded-lg border-2 flex items-center justify-center font-mono text-sm font-extrabold shadow-lg transition-all ${
                    revealed ? 'bg-white text-slate-900 border-amber-300' : 'bg-indigo-900 text-amber-200 border-amber-400/50'
                  }`}
                >
                  {revealed ? c : '★'}
                </div>
              ))}
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'ট্রেইল! শোডাউন ২.৫x জয়' : 'Trail! Showdown 2.5x Win') : isBn ? 'See বা Blind চাল দিন' : 'Play Blind or Seen Chaal'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'hazari': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-sky-950/75">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-200">
              <span>{isBn ? 'হাজারী (৯ তাস)' : 'Hazari 9-Card'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? '3/3 Sets ✓' : 'Auto Sort'}</span>
            </div>

            <div className="space-y-1.5">
              {[
                { label: isBn ? '১ম সেট · Trail' : 'Set 1 · Trail', cards: ['Q♠', 'Q♥', 'Q♣'] },
                { label: isBn ? '২য় সেট · Pure' : 'Set 2 · Pure', cards: ['9♦', '10♦', 'J♦'] },
                { label: isBn ? '৩য় সেট · Color' : 'Set 3 · Color', cards: ['A♣', '8♣', '4♣'] }
              ].map((s, idx) => (
                <div key={idx} className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/15 flex items-center justify-between">
                  <span className="text-[10px] text-amber-200 font-semibold">{s.label}</span>
                  <div className="flex gap-1">
                    {s.cards.map((c) => (
                      <span key={c} className="px-1.5 py-0.5 rounded bg-white text-slate-900 font-mono text-[10px] font-bold">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'শোডাউন জয় ২.৪x!' : 'Showdown Victory 2.4x!') : isBn ? 'তিনটি শক্তিশালী সেট সাজান' : 'Lock 3 Winning Trios'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'twenty_nine': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-emerald-950/80">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200">
              <span>{isBn ? '২৯ পার্টনারশিপ (২v২)' : '29 Partnership (2v2)'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? 'Team 20/19' : 'Bid 19'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-black/35 border border-white/15 text-center space-y-2">
              <div className="text-[10px] text-emerald-300 font-semibold">
                {isBn ? 'পার্টনার (উত্তর) + আপনি (দক্ষিণ)' : 'Partner (North) + You (South)'}
              </div>
              <div className="flex justify-center gap-2">
                {['J♠ (3)', '9♠ (2)', 'A♥ (1)'].map((c) => (
                  <div key={c} className="px-2 py-2.5 rounded-lg bg-white text-slate-900 font-mono text-[11px] font-extrabold shadow">
                    {c}
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'পার্টনারশিপ জয় · ২.১x!' : 'Team Bid Met · 2.1x Win!') : isBn ? 'গোপন ট্রাম্প প্রকাশ করুন' : 'Reveal Hidden Trump'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'call_bridge': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-sky-950/80">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-200">
              <span>{isBn ? 'কল ব্রিজ (♠ ট্রাম্প)' : 'Call Bridge (♠ Trump)'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? '8/7 Tricks' : 'Call: 4'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-black/35 border border-white/15 flex items-center justify-center gap-2 my-2">
              {['A♠', 'K♠', '10♥', 'Q♥'].map((c, idx) => (
                <div
                  key={c}
                  className={`w-10 h-14 rounded-lg border font-mono text-xs font-extrabold flex items-center justify-center ${
                    idx === 0 ? 'bg-amber-300 text-slate-950 border-white scale-105 shadow-lg' : 'bg-white text-slate-900 border-slate-300'
                  }`}
                >
                  {c}
                </div>
              ))}
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'কল পূর্ণ · ২.২x জয়!' : 'Contract Met · 2.2x Win!') : isBn ? '২v২ পার্টনারশিপ বা ৪P সোলো' : '2v2 Partnership or 4P Solo'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'spades_partner': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-blue-950/85">
            <div className="flex items-center justify-between text-[11px] font-mono text-sky-200">
              <span>{isBn ? 'স্পেডস (২v২ টিম)' : 'Spades (2v2 Team)'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? 'Nil +100 ✓' : 'Team Bid: 5'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-black/35 border border-white/15 text-center space-y-2 my-2">
              <div className="text-[10px] text-sky-300 font-semibold">
                {isBn ? 'পার্টনার Nil বিড করেছে · আপনি A♠ দিয়ে বাঁচান' : 'Partner bid Nil · Shield with A♠'}
              </div>
              <div className="flex justify-center gap-2">
                {['A♠', 'K♠', '4♥', '2♣'].map((c, idx) => (
                  <div
                    key={c}
                    className={`w-10 h-14 rounded-lg border font-mono text-xs font-extrabold flex items-center justify-center ${
                      idx === 0 ? 'bg-amber-300 text-slate-950 border-white scale-105 shadow-lg' : 'bg-white text-slate-900 border-slate-300'
                    }`}
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'Nil সফল · ২.৮x বোনাস!' : 'Nil Bonus · 2.8x Win!') : isBn ? 'টিম কনট্র্যাক্ট পূরণ করুন' : 'Meet Your Team Contract'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'court_piece': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-emerald-950/85">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200">
              <span>{isBn ? 'কোর্ট পিস / রং (২v২)' : 'Court Piece / Rang'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? '7–0 Kot! 🔥' : 'Race to 7'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-black/35 border border-white/15 space-y-2 my-2">
              <div className="text-[10px] text-emerald-300 font-semibold text-center">
                {isBn ? 'প্রথম ৫ তাস দেখে রং: ♥ Hearts' : 'First 5 cards → Trump: ♥ Hearts'}
              </div>
              <div className="flex justify-center gap-2">
                {['A♥', 'K♥', 'Q♥', 'J♠'].map((c, idx) => (
                  <div
                    key={c}
                    className={`w-10 h-14 rounded-lg border font-mono text-xs font-extrabold flex items-center justify-center ${
                      idx === 0 ? 'bg-amber-300 text-slate-950 border-white scale-105 shadow-lg' : 'bg-white text-slate-900 border-slate-300'
                    }`}
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'রয়্যাল কোট · ২.৬x জয়!' : 'Royal Kot · 2.6x Win!') : isBn ? 'প্রথম ৭ হাত জিতুন' : 'First to 7 Tricks Wins'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'mendicot': {
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-rose-950/85">
            <div className="flex items-center justify-between text-[11px] font-mono text-rose-200">
              <span>{isBn ? 'মেন্দিকোট / দেহলা পাকড়' : 'Mendicot / Dehla Pakad'}</span>
              <span className="text-amber-300 font-bold">{step >= 2 ? '4/4 Tens!' : '3 Tens Lead'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-black/35 border border-white/15 space-y-2 my-2">
              <div className="text-[10px] text-rose-200 font-semibold text-center">
                {isBn ? 'টার্গেট: ৪টি ১০ (দেহলা) দখল করুন' : 'Goal: Capture all four 10s'}
              </div>
              <div className="flex justify-center gap-2">
                {['10♠', '10♥', '10♦', '10♣'].map((c) => (
                  <div
                    key={c}
                    className="w-10 h-14 rounded-lg border bg-amber-300 text-slate-950 border-white font-mono text-xs font-extrabold flex items-center justify-center shadow-lg"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2 ? (isBn ? 'মেন্দিকোট! ২.৭x সুইপ জয়' : 'MENDICOT! 2.7x Sweep') : isBn ? 'কাট করে গোপন হুকুম খুলুন' : 'Cut Void Suit to Set Trump'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }

      case 'ring_toss':
      case 'can_knockdown':
      case 'balloon_dart':
      case 'wheel_fortune':
      case 'cup_shell':
      case 'coin_pusher':
      case 'duck_shoot':
      case 'hammer_bell':
      case 'marble_jar':
      case 'claw_grabber':
      case 'hook_duck':
      case 'whack_mole': {
        const badgeMap: Record<string, { emoji: string; labelBn: string; labelEn: string; mult: string }> = {
          ring_toss: { emoji: '⭕🍾', labelBn: 'বোতলের গলায় রিং পরান', labelEn: 'Ring the center +50 bottle', mult: '2.5x' },
          can_knockdown: { emoji: '🥫⚾', labelBn: 'নিচের ক্যান আগে ফেলুন', labelEn: 'Hit bottom cans to collapse all', mult: '2.5x' },
          balloon_dart: { emoji: '🎈🎯', labelBn: 'সোনালী বেলুনে +৩০ ডার্ট', labelEn: 'Snipe Gold +30 balloons', mult: '2.4x' },
          wheel_fortune: { emoji: '🎡✨', labelBn: 'সোনালী ৩.০x স্লাইসে স্পিন', labelEn: 'Spin for 3.0x Golden Wedge', mult: '3.0x' },
          cup_shell: { emoji: '🥣🟡', labelBn: 'সোনালী মুক্তার গতি দেখুন', labelEn: 'Track the golden pearl', mult: '2.8x' },
          coin_pusher: { emoji: '🪙⬇️', labelBn: '৮/১৬/৩২ লেয়ার · প্রতি চাপে কন্টিনিউ ড্রপ', labelEn: '8/16/32 Layers · Continuous Instant Drops', mult: '100x' },
          duck_shoot: { emoji: '🦆🎯', labelBn: 'চলমান সোনালী হাঁস শট', labelEn: 'Hit moving Golden Ducks (+30)', mult: '2.4x' },
          hammer_bell: { emoji: '🔨🔔', labelBn: '৯০%+ সোনালী জোনে হাতুড়ি', labelEn: 'Strike 90%+ Gold Bell Zone', mult: '2.5x' },
          marble_jar: { emoji: '🔵🟢', labelBn: 'রিং থেকে ৩+ গুলি আউট', labelEn: 'Knock 3+ marbles outside ring', mult: '2.4x' },
          claw_grabber: { emoji: '🦾👑', labelBn: 'ক্রাউন ক্যাপসুলে ক্ল ড্রপ', labelEn: 'Drop claw onto 👑 Crown capsule', mult: '2.5x' },
          hook_duck: { emoji: '🦆🪝', labelBn: 'পুকুর থেকে ৩টি হাঁস হুক', labelEn: 'Hook 3 floating prize ducks', mult: '2.4x' },
          whack_mole: { emoji: '🐹👑', labelBn: 'দ্রুত ক্রাউন ও ক্রিটার ট্যাপ', labelEn: 'Tap popping Crowns (+25) fast', mult: '2.3x' }
        };
        const info = badgeMap[gameId];
        return (
          <div className="flex-1 p-3.5 flex flex-col justify-between relative bg-amber-950/90">
            <div className="flex items-center justify-between text-[11px] font-mono text-amber-200">
              <span>{isBn ? 'মেলা স্টল গেম' : 'Carnival Stall'}</span>
              <span className="text-emerald-300 font-bold">{info.mult} Max</span>
            </div>

            <div className="p-3 rounded-xl bg-black/40 border border-amber-300/30 text-center space-y-2 my-2">
              <div className="text-3xl leading-none">{info.emoji}</div>
              <div className="text-xs font-semibold text-amber-100">
                {isBn ? info.labelBn : info.labelEn}
              </div>
              <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  style={{ width: `${step >= 2 ? 92 : 62}%` }}
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                />
              </div>
            </div>

            <div className="py-2 rounded-lg bg-amber-400 text-slate-950 text-center text-xs font-bold">
              {step >= 2
                ? isBn ? `দারুণ স্ট্রাইক! ${info.mult} জয়` : `Clean Stall Win · ${info.mult}`
                : isBn ? 'সঠিক সময়ে ট্যাপ করুন' : 'Time Your Action in the Green Zone'}
            </div>
            <TouchPointer xPct={50} yPct={88} pressing={pressing} />
          </div>
        );
      }
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950">
      <StudioPhoneTopBar
        title={gameName}
        balanceText={step === 3 && subProgress > 0.5 ? '৳1,480.00' : '৳1,250.00'}
        elapsedSec={elapsedSec}
        timeStr="07:40"
      />
      {renderGameBody()}
    </div>
  );
};

export const GameTutorialReels: React.FC<GameTutorialReelsProps> = ({
  games,
  initialGameId,
  lang,
  onClose,
  onPlayGame
}) => {
  const t = useT(lang);
  const initialIdx = Math.max(
    0,
    games.findIndex((g) => g.id === initialGameId)
  );
  const [gameIndex, setGameIndex] = useState<number>(initialIdx);

  const activeGame = games[gameIndex] ?? games[0];
  const steps = useMemo(() => activeGame?.tutorial.steps ?? [], [activeGame]);
  const tip = activeGame?.tutorial.tip ?? '';

  const {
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
  } = useReelPlayback({
    activeKey: activeGame?.id ?? initialGameId,
    steps,
    tip,
    lang
  });

  const goGame = (delta: number) => {
    if (games.length <= 1) return;
    soundFx.click();
    setGameIndex((prev) => (prev + delta + games.length) % games.length);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goStep(step + 1);
      else if (e.key === 'ArrowLeft') goStep(step - 1);
      else if (e.key === 'ArrowDown') goGame(1);
      else if (e.key === 'ArrowUp') goGame(-1);
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const currentStepText = useMemo(() => steps[step] ?? '', [steps, step]);
  const totalSec = Math.round((totalSteps * STEP_MIN_MS) / 1000);
  const elapsedSec = Math.min(
    totalSec,
    Math.floor(((step + subProgress) * STEP_MIN_MS) / 1000)
  );

  if (!activeGame) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${activeGame.name} ${t.games.reelSubtitle}`}
    >
      <div className="flex items-center justify-center gap-5 w-full max-w-2xl">
        {/* Vertical 9:16 Studio Phone Screen Video Reel Frame */}
        <div className="relative w-full max-w-[390px] h-[min(92vh,760px)] aspect-[9/16] rounded-[34px] overflow-hidden bg-slate-950 border-[4px] border-slate-700/90 ring-1 ring-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col justify-between select-none">
          {/* Top Progress & Studio Controls */}
          <div className="relative z-20 px-3.5 pt-3 pb-2.5 bg-slate-950/95 border-b border-white/10 space-y-2.5">
            {/* Segmented Reels Progress Bars */}
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
            >
              {steps.map((_, idx) => {
                const fill = idx < step ? 100 : idx === step ? Math.min(100, subProgress * 100) : 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goStep(idx)}
                    aria-label={`${t.games.reelStepLabel} ${idx + 1}`}
                    className="h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                  >
                    <div
                      className="h-full bg-emerald-400 transition-[width] duration-75"
                      style={{ width: `${fill}%` }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {activeGame.img ? (
                  <img
                    src={activeGame.img}
                    alt={activeGame.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
                    <Calculator className="w-4 h-4 text-emerald-400" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{activeGame.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                    00:{String(elapsedSec).padStart(2, '0')} / 00:{String(totalSec).padStart(2, '0')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <VoiceToggleButton
                  voiceOn={voiceOn}
                  onToggle={toggleVoice}
                  labelOn={t.games.voiceOn}
                  labelOff={t.games.voiceOff}
                />
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? t.games.reelPause : t.games.reelPlay}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundOn ? t.common.soundOff : t.common.soundOn}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.common.close}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Center Animated Screen-Recording Stage */}
          <div className="relative flex-1 overflow-hidden">
            <ReelScreenStage
              gameId={activeGame.id}
              gameName={activeGame.name}
              step={step}
              subProgress={subProgress}
              elapsedSec={elapsedSec}
              lang={lang}
            />

            {/* Paused center overlay indicator */}
            {!isPlaying && (
              <div className="pointer-events-none absolute inset-0 z-20 bg-slate-950/35 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-slate-950/85 border border-white/25 flex items-center justify-center text-white shadow-xl">
                  {finished ? <RotateCcw className="w-6 h-6" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
                </div>
              </div>
            )}

            {/* Tap Left / Center / Right Reel zones */}
            <button
              type="button"
              onClick={() => goStep(step - 1)}
              aria-label="Previous step"
              className="absolute inset-y-0 left-0 w-1/4 z-20 cursor-pointer bg-transparent"
            />
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? t.games.reelPause : t.games.reelPlay}
              className="absolute inset-y-0 left-1/4 w-1/2 z-20 cursor-pointer bg-transparent"
            />
            <button
              type="button"
              onClick={() => goStep(step + 1)}
              aria-label="Next step"
              className="absolute inset-y-0 right-0 w-1/4 z-20 cursor-pointer bg-transparent"
            />
          </div>

          {/* Bottom Studio Caption Deck & Thumb-Zone Actions */}
          <div className="relative z-20 bg-gradient-to-t from-slate-950 via-slate-950/95 to-slate-950/85 px-4 pt-3 pb-4 space-y-2.5 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-emerald-400 font-semibold">
                {t.games.reelStepLabel} 0{step + 1} / 0{totalSteps}
              </span>
              <VoiceEqualizer
                active={voiceOn && isSpeaking && isPlaying}
                label={t.games.voiceNarrating}
              />
              <span className="text-slate-400">
                {gameIndex + 1} / {games.length}
              </span>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <p className="text-[13px] font-medium text-white leading-relaxed">
                {currentStepText}
              </p>
            </div>

            {step === totalSteps - 1 && (
              <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/25 px-3 py-2 text-xs text-slate-200 leading-relaxed">
                <strong className="text-emerald-400 font-semibold">
                  {t.games.tutorialTipLabel}:
                </strong>{' '}
                {activeGame.tutorial.tip}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goStep(step - 1)}
                  disabled={step === 0}
                  aria-label="Previous step"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={finished ? handleReplay : () => goStep(step + 1)}
                  aria-label={finished ? t.games.reelReplay : 'Next step'}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {finished ? <RotateCcw className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                {games.length > 1 && (
                  <button
                    type="button"
                    onClick={() => goGame(1)}
                    aria-label={t.games.reelNextGame}
                    className="min-h-[44px] px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap sm:hidden cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>{t.games.reelNextGame}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={Boolean(activeGame.inMaint)}
                onClick={() => {
                  onClose();
                  onPlayGame(activeGame.id);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>{t.common.playNow}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Side Rail for Vertical Reels Game Switching */}
        {games.length > 1 && (
          <div className="hidden sm:flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => goGame(-1)}
              aria-label={t.games.reelPrevGame}
              className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
              title={t.games.reelPrevGame}
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {gameIndex + 1}/{games.length}
            </div>
            <button
              type="button"
              onClick={() => goGame(1)}
              aria-label={t.games.reelNextGame}
              className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
              title={t.games.reelNextGame}
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReplay}
              aria-label={t.games.reelReplay}
              className="mt-2 min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
              title={t.games.reelReplay}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.back}
              className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              title={t.common.close}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
