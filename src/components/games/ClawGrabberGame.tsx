import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { ArrowDown, ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

interface PrizeCapsule {
  id: number;
  xPct: number;
  kind: 'coin' | 'gem' | 'crown' | 'gift';
  labelEn: string;
  labelBn: string;
  mult: number;
  pts: number;
  grabbed: boolean;
}

const CAPSULES: PrizeCapsule[] = [
  { id: 0, xPct: 14, kind: 'coin', labelEn: 'Gold Token', labelBn: 'গোল্ড কয়েন', mult: 1.2, pts: 30, grabbed: false },
  { id: 1, xPct: 32, kind: 'gem', labelEn: 'Diamond Capsule', labelBn: 'ডায়মন্ড', mult: 2.0, pts: 60, grabbed: false },
  { id: 2, xPct: 50, kind: 'crown', labelEn: 'Royal Crown', labelBn: 'রয়্যাল ক্রাউন', mult: 2.5, pts: 90, grabbed: false },
  { id: 3, xPct: 68, kind: 'gift', labelEn: 'Prize Box', labelBn: 'গিফট বক্স', mult: 1.5, pts: 45, grabbed: false },
  { id: 4, xPct: 86, kind: 'coin', labelEn: 'Gold Token', labelBn: 'গোল্ড কয়েন', mult: 1.2, pts: 30, grabbed: false }
];

const CapsulePrizeSvg: React.FC<{ cap: PrizeCapsule }> = ({ cap }) => {
  const shellColor =
    cap.kind === 'crown'
      ? '#fbbf24'
      : cap.kind === 'gem'
        ? '#06b6d4'
        : cap.kind === 'gift'
          ? '#f43f5e'
          : '#d97706';

  return (
    <svg viewBox="0 0 54 54" className="w-11 h-11 drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]">
      <circle cx="27" cy="27" r="23" fill="rgba(255,255,255,0.12)" stroke={shellColor} strokeWidth="2.5" />
      <path d="M5 27 H49" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      {cap.kind === 'crown' && (
        <path
          d="M14 33 L16 19 L22 26 L27 16 L32 26 L38 19 L40 33 Z"
          fill="#fde047"
          stroke="#92400e"
          strokeWidth="1.5"
        />
      )}
      {cap.kind === 'gem' && (
        <polygon points="27,13 39,23 27,40 15,23" fill="#67e8f9" stroke="#0e7490" strokeWidth="1.5" />
      )}
      {cap.kind === 'gift' && (
        <g>
          <rect x="16" y="19" width="22" height="18" rx="3" fill="#fb7185" stroke="#fff1f2" strokeWidth="1.2" />
          <rect x="25" y="19" width="4" height="18" fill="#fef08a" />
          <rect x="16" y="26" width="22" height="4" fill="#fef08a" />
        </g>
      )}
      {cap.kind === 'coin' && (
        <g>
          <circle cx="27" cy="27" r="11" fill="#fbbf24" stroke="#fef08a" strokeWidth="2" />
          <text x="27" y="31" textAnchor="middle" fontSize="13" fontWeight="900" fill="#78350f">
            ৳
          </text>
        </g>
      )}
      <ellipse cx="18" cy="15" rx="5" ry="2.2" transform="rotate(-25 18 15)" fill="#ffffff" opacity="0.5" />
    </svg>
  );
};

export const ClawGrabberGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [clawX, setClawX] = useState(50);
  const [dropping, setDropping] = useState(false);
  const [triesLeft, setTriesLeft] = useState(3);
  const [capsules, setCapsules] = useState<PrizeCapsule[]>(CAPSULES);
  const [bestMult, setBestMult] = useState(0);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const dropTimerRef = useRef<number | null>(null);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current);
    };
  }, []);

  const resetRound = useCallback(() => {
    if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current);
    soundFx.click();
    setClawX(50);
    setDropping(false);
    setTriesLeft(3);
    setCapsules(CAPSULES.map((c) => ({ ...c, grabbed: false })));
    setBestMult(0);
    setScore(0);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'ক্ল সরিয়ে ক্রাউন (২.৫x) বা ডায়মন্ড (২x) ক্যাপসুলের উপরে নিয়ে ড্রপ চাপুন!'
        : 'Align the 3-prong steel claw above a prize capsule and press Drop!'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  const finishRound = useCallback(
    (finalMult: number, totalScore: number) => {
      setPhase('ended');
      const mult = finalMult > 0 ? Number((finalMult * payoutScale).toFixed(2)) : 0;
      const payout = mult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (mult > 0) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `ক্ল ক্যাচ সফল! জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Prize Grabbed! Won ৳${payout.toFixed(0)} (${mult}x)`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? 'ক্যাপসুল ফসকে গেছে! পরের বার মাঝখানে নিশানা করুন।'
            : 'The claw slipped off! Center directly above a capsule next round.'
        );
      }

      setSettling(true);
      void onFinishRound({
        payout,
        score: totalScore,
        outcome: mult > 0 ? 'win' : 'loss'
      }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const moveClaw = (delta: number) => {
    if (phase !== 'playing' || dropping) return;
    soundFx.click();
    setClawX((prev) => Math.max(10, Math.min(90, prev + delta)));
  };

  const handleDrop = () => {
    if (phase !== 'playing' || dropping || triesLeft <= 0) return;
    setDropping(true);
    soundFx.card();

    dropTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const target = capsules.find((c) => !c.grabbed && Math.abs(c.xPct - clawX) <= 8);
      const gripChance = target
        ? Math.max(0.35, 0.92 - Math.abs(target.xPct - clawX) * 0.04 - (winRateRef.current - 50) * 0.003)
        : 0;
      const caught = Boolean(target && Math.random() < gripChance);

      const nextTries = triesLeft - 1;
      setTriesLeft(nextTries);
      setDropping(false);

      if (caught && target) {
        soundFx.ding();
        const nextBest = Math.max(bestMult, target.mult);
        const nextScore = score + target.pts;
        setBestMult(nextBest);
        setScore(nextScore);
        setCapsules((prev) => prev.map((c) => (c.id === target.id ? { ...c, grabbed: true } : c)));
        setStatusMsg(
          isBn
            ? `${target.labelBn} ধরেছেন (${target.mult}x)! ${nextTries > 0 && target.mult < 2.5 ? 'আরও বড় প্রাইজের জন্য চেষ্টা করতে পারেন।' : ''}`
            : `Caught ${target.labelEn} (${target.mult}x)! ${nextTries > 0 && target.mult < 2.5 ? 'Try for a bigger capsule!' : ''}`
        );
        if (nextTries <= 0 || target.mult >= 2.5) {
          finishRound(nextBest, nextScore);
        }
      } else {
        setStatusMsg(
          isBn
            ? target ? 'একটু পিছলে গেছে! নিখুঁত সেন্টার করুন।' : 'ফাঁকা জায়গায় ড্রপ হয়েছে!'
            : target ? 'Slipped out of the grip! Center tighter.' : 'Empty spot! Position directly over a prize.'
        );
        if (nextTries <= 0) {
          finishRound(bestMult, score);
        }
      }
    }, 520);
  };

  const maxMult = Number((2.5 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'প্রাইজ ক্ল মেশিন (Claw Grabber)' : 'Carnival Prize Claw Machine'}
      subtitle={isBn ? '৩টি কয়েন ট্রাই · সেরা ক্যাপসুলের গুণিতকে পেমেন্ট (সর্বোচ্চ ২.৫x)' : '3 claw drops · Best grabbed capsule pays up to 2.5x'}
      theme="carnival_royal"
      gameId="claw_grabber"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-indigo-300/25 text-amber-200 font-bold tabular-nums">
          {isBn ? 'সেরা:' : 'Best:'} {bestMult}x · {triesLeft} {isBn ? 'ট্রাই' : 'tries'}
        </div>
      }
    >
      {/* Glass Arcade Crane Cabinet */}
      <div className="relative h-64 rounded-2xl bg-gradient-to-b from-[#172154]/95 via-[#0f172a]/95 to-[#1e1b4b]/90 border-4 border-amber-400/50 shadow-[inset_0_10px_28px_rgba(0,0,0,0.8)] overflow-hidden p-4">
        {/* Glass reflection streaks */}
        <div className="pointer-events-none absolute -top-12 left-8 w-24 h-80 bg-gradient-to-r from-white/10 to-transparent rotate-12" />

        {/* Steel Overhead Gantry Rail */}
        <div className="h-3 rounded-full bg-gradient-to-b from-slate-300 to-slate-600 border border-slate-200/40 mx-3 shadow" />

        {/* Trolley + Cable + 3-Prong Mechanical Steel Claw */}
        <div
          style={{ left: `${clawX}%` }}
          className="absolute top-6 -translate-x-1/2 flex flex-col items-center transition-all duration-150 z-20"
        >
          <div className="w-10 h-4 rounded-md bg-gradient-to-b from-amber-300 to-amber-600 border border-amber-100 shadow-md" />
          <div
            className={`w-1 bg-gradient-to-r from-slate-400 via-white to-slate-500 transition-all duration-300 ${
              dropping ? 'h-28' : 'h-10'
            }`}
          />
          <svg viewBox="0 0 60 34" className="w-14 h-8 -mt-1 drop-shadow-[0_4px_6px_rgba(0,0,0,0.7)]">
            <circle cx="30" cy="6" r="5" fill="#94a3b8" stroke="#f8fafc" strokeWidth="1.5" />
            <path
              d={dropping ? 'M30 8 L18 22 L24 31' : 'M30 8 L10 20 L16 30'}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={dropping ? 'M30 8 L42 22 L36 31' : 'M30 8 L50 20 L44 30'}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="30" y1="8" x2="30" y2="27" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>

        {/* Illuminated Prize Bin Floor */}
        <div className="absolute bottom-3 inset-x-4 h-20">
          {capsules.map((cap) => (
            <div
              key={cap.id}
              style={{ left: `${cap.xPct}%` }}
              className={`absolute bottom-0 -translate-x-1/2 flex flex-col items-center transition-all duration-300 ${
                cap.grabbed ? 'opacity-15 scale-75' : 'opacity-100 scale-100'
              }`}
            >
              <CapsulePrizeSvg cap={cap} />
              <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/75 border border-amber-300/40 text-[10px] font-mono font-extrabold text-amber-300 tabular-nums">
                {cap.mult}x
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {phase === 'playing' ? (
          <>
            <button
              type="button"
              disabled={dropping}
              onClick={() => moveClaw(-9)}
              className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {isBn ? 'বামে' : 'Left'}
            </button>
            <button
              type="button"
              disabled={dropping}
              onClick={handleDrop}
              className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 text-slate-950 font-extrabold text-sm shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
              {isBn ? `ড্রপ (${triesLeft})` : `Drop Claw (${triesLeft})`}
            </button>
            <button
              type="button"
              disabled={dropping}
              onClick={() => moveClaw(9)}
              className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              {isBn ? 'ডানে' : 'Right'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        ) : (
          stake === 0 && (
            <button
              type="button"
              disabled={settling}
              onClick={resetRound}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'আবার খেলুন' : 'Play Again'}
            </button>
          )
        )}
      </div>

      <StallStatusStrip message={statusMsg} active={phase === 'playing'} />
    </StallBoothShell>
  );
};
