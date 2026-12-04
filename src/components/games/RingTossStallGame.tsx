import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { RotateCcw } from 'lucide-react';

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

interface BottlePeg {
  id: number;
  xPct: number;
  pts: number;
  glassMain: string;
  glassDark: string;
  labelBg: string;
  ringed: boolean;
}

const INITIAL_PEGS: BottlePeg[] = [
  { id: 0, xPct: 14, pts: 20, glassMain: '#38bdf8', glassDark: '#0369a1', labelBg: '#e0f2fe', ringed: false },
  { id: 1, xPct: 32, pts: 30, glassMain: '#fb7185', glassDark: '#be123c', labelBg: '#ffe4e6', ringed: false },
  { id: 2, xPct: 50, pts: 50, glassMain: '#fbbf24', glassDark: '#b45309', labelBg: '#fef3c7', ringed: false },
  { id: 3, xPct: 68, pts: 30, glassMain: '#34d399', glassDark: '#047857', labelBg: '#d1fae5', ringed: false },
  { id: 4, xPct: 86, pts: 20, glassMain: '#a78bfa', glassDark: '#6d28d9', labelBg: '#ede9fe', ringed: false }
];

const CarnivalBottleSvg: React.FC<{ peg: BottlePeg }> = ({ peg }) => (
  <svg viewBox="0 0 60 98" className="w-11 h-20 sm:w-12 sm:h-22 drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] overflow-visible">
    <defs>
      <linearGradient id={`btl-${peg.id}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={peg.glassMain} />
        <stop offset="55%" stopColor={peg.glassMain} />
        <stop offset="100%" stopColor={peg.glassDark} />
      </linearGradient>
    </defs>
    {/* Cork stopper */}
    <rect x="24" y="4" width="12" height="8" rx="2" fill="#d97706" stroke="#78350f" strokeWidth="1" />
    {/* Neck & Lip */}
    <rect x="22" y="10" width="16" height="5" rx="2" fill={peg.glassDark} stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="1" />
    <path d="M23 15 L37 15 L39 34 C45 38 48 44 48 53 L48 88 C48 92 45 94 41 94 L19 94 C15 94 12 92 12 88 L12 53 C12 44 15 38 21 34 Z" fill={`url(#btl-${peg.id})`} stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
    {/* Gold neck band */}
    <rect x="22" y="24" width="16" height="4" rx="1" fill="#fcd34d" opacity="0.9" />
    {/* Glass Highlight */}
    <path d="M18 46 C18 42 20 39 23 36 L25 36 L23 88 L17 88 Z" fill="#ffffff" opacity="0.28" />
    <rect x="25" y="17" width="3" height="14" rx="1.5" fill="#ffffff" opacity="0.35" />
    {/* Vintage Label */}
    <rect x="16" y="54" width="28" height="22" rx="3" fill={peg.labelBg} stroke="#92400e" strokeWidth="1" />
    <text x="30" y="68" textAnchor="middle" fontSize="10" fontWeight="900" fontFamily="monospace" fill="#451a03">
      +{peg.pts}
    </text>
    {/* Ringed braided rope ring resting around bottle neck */}
    {peg.ringed && (
      <g>
        <ellipse cx="30" cy="31" rx="22" ry="7" fill="none" stroke="#92400e" strokeWidth="7" />
        <ellipse cx="30" cy="30" rx="22" ry="7" fill="none" stroke="#fbbf24" strokeWidth="4.5" />
        <ellipse cx="30" cy="30" rx="22" ry="7" fill="none" stroke="#fef08a" strokeWidth="1.5" strokeDasharray="5 4" />
      </g>
    )}
  </svg>
);

export const RingTossStallGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [pegs, setPegs] = useState<BottlePeg[]>(INITIAL_PEGS);
  const [ringsLeft, setRingsLeft] = useState(5);
  const [score, setScore] = useState(0);
  const [aimX, setAimX] = useState(50);
  const [power, setPower] = useState(50);
  const [throwingRing, setThrowingRing] = useState<{ x: number; y: number; hit: boolean; inFlight: boolean } | null>(null);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const tossTimerRef = useRef<number | null>(null);
  const dirAimRef = useRef(1);
  const dirPowRef = useRef(1);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (tossTimerRef.current) window.clearTimeout(tossTimerRef.current);
    };
  }, []);

  const resetRound = useCallback(() => {
    if (tossTimerRef.current) window.clearTimeout(tossTimerRef.current);
    soundFx.click();
    setPegs(INITIAL_PEGS.map((p) => ({ ...p, ringed: false })));
    setRingsLeft(5);
    setScore(0);
    setAimX(50);
    setPower(50);
    setThrowingRing(null);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'চলমান নিশানা দেখে রিং ছুড়ুন! কমপক্ষে ৭০ পয়েন্ট পেলে পুরস্কার।'
        : 'Time the moving aim & power bar to ring the bottles! Score 70+ to win.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  // Smooth cursor oscillation
  useEffect(() => {
    if (phase !== 'playing' || throwingRing) return;
    const speedFactor = 1 + (winRateRef.current - 50) / 140;
    const timer = window.setInterval(() => {
      setAimX((prev) => {
        let next = prev + dirAimRef.current * 2.4 * speedFactor;
        if (next >= 92) {
          next = 92;
          dirAimRef.current = -1;
        } else if (next <= 8) {
          next = 8;
          dirAimRef.current = 1;
        }
        return next;
      });
      setPower((prev) => {
        let next = prev + dirPowRef.current * 3.1 * speedFactor;
        if (next >= 95) {
          next = 95;
          dirPowRef.current = -1;
        } else if (next <= 15) {
          next = 15;
          dirPowRef.current = 1;
        }
        return next;
      });
    }, 36);
    return () => window.clearInterval(timer);
  }, [phase, throwingRing]);

  const finishGame = useCallback(
    (finalScore: number) => {
      setPhase('ended');
      const maxMult = Number((2.5 * payoutScale).toFixed(2));
      const baseMult = finalScore >= 110 ? 2.5 : finalScore >= 70 ? 1.8 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      if (baseMult > 0) {
        soundFx.win();
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `দারুণ রিং টস! স্কোর ${finalScore} · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Clean Ring Toss! Score ${finalScore} · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({ payout, score: finalScore, outcome: 'win' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `মোট ${finalScore} পয়েন্ট (৭০+ প্রয়োজন ছিল)।`
            : `Scored ${finalScore} pts (needed 70+ to cash out, max ${maxMult}x).`
        );
        setSettling(true);
        void onFinishRound({ payout: 0, score: finalScore, outcome: 'loss' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const handleToss = () => {
    if (phase !== 'playing' || throwingRing || ringsLeft <= 0) return;
    soundFx.click();

    const depthGood = power >= 40 && power <= 82;
    const hitTolerance = winRateRef.current >= 65 ? 6.5 : 8.5;
    const matched = pegs.find((p) => !p.ringed && Math.abs(p.xPct - aimX) <= hitTolerance && depthGood);

    const nextRings = ringsLeft - 1;
    setThrowingRing({ x: aimX, y: 78, hit: Boolean(matched), inFlight: true });

    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      setThrowingRing({ x: aimX, y: matched ? 32 : power < 40 ? 64 : 18, hit: Boolean(matched), inFlight: false });
    });

    tossTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      let nextScore = score;
      if (matched) {
        soundFx.ding();
        nextScore += matched.pts;
        setPegs((prev) => prev.map((p) => (p.id === matched.id ? { ...p, ringed: true } : p)));
        setScore(nextScore);
        setStatusMsg(isBn ? `+${matched.pts} পয়েন্ট! নিখুঁত রিং!` : `+${matched.pts} pts! Clean ring!`);
      } else {
        setStatusMsg(
          isBn
            ? depthGood ? 'বোতল মিস হয়েছে! লক্ষ্য স্থির রাখুন।' : 'থ্রো পাওয়ার সবুজ জোনের (40–82%) মধ্যে রাখুন।'
            : depthGood ? 'Missed the peg! Keep your aim aligned.' : 'Time your throw inside the 40–82% power zone.'
        );
      }
      setRingsLeft(nextRings);
      setThrowingRing(null);
      if (nextRings <= 0) {
        finishGame(nextScore);
      }
    }, 360);
  };

  const maxMult = Number((2.5 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'রিং টস স্টল (Ring Toss)' : 'Carnival Ring Toss Stall'}
      subtitle={isBn ? '৫টি রিং দিয়ে বোতল টার্গেট করুন · ৭০+ পয়েন্টে জয়' : 'Toss 5 rope rings onto the prize bottles · 70+ pts wins'}
      theme="amber_wood"
      gameId="ring_toss"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-emerald-200 font-bold tabular-nums">
          {isBn ? 'স্কোর:' : 'Score:'} {score} · {isBn ? 'রিং:' : 'Rings:'} {ringsLeft}
        </div>
      }
    >
      {/* Fairground Wooden Bottle Bench */}
      <div className="relative h-64 rounded-2xl bg-gradient-to-b from-[#1a0d06]/90 via-[#2a1509]/85 to-[#3d200d]/95 border-2 border-amber-400/30 shadow-[inset_0_8px_28px_rgba(0,0,0,0.75)] overflow-hidden p-4 flex flex-col justify-between">
        {/* Backlit Wooden Pegboard Backdrop */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, rgba(251,191,36,0.18) 0px, rgba(251,191,36,0.18) 2px, transparent 2px, transparent 28px)'
          }}
        />

        {/* Glass Bottle Row on Wooden Plank */}
        <div className="relative h-36 mt-2">
          {pegs.map((peg) => (
            <div
              key={peg.id}
              style={{ left: `${peg.xPct}%` }}
              className="absolute bottom-3 -translate-x-1/2 flex flex-col items-center z-10"
            >
              <CarnivalBottleSvg peg={peg} />
            </div>
          ))}
          {/* Thick Oak Counter Shelf */}
          <div className="absolute bottom-0 inset-x-2 h-4 rounded-lg bg-gradient-to-b from-[#a15927] via-[#753b14] to-[#421f07] border border-amber-300/35 shadow-[0_6px_14px_rgba(0,0,0,0.75)]" />
        </div>

        {/* Moving Crosshair Reticle */}
        {phase === 'playing' && (
          <div
            style={{ left: `${aimX}%` }}
            className="absolute top-12 -translate-x-1/2 pointer-events-none z-20"
          >
            <svg viewBox="0 0 36 36" className="w-8 h-8 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]">
              <circle cx="18" cy="18" r="12" fill="none" stroke="#fde047" strokeWidth="2" strokeDasharray="5 3" />
              <line x1="18" y1="2" x2="18" y2="11" stroke="#fde047" strokeWidth="2" />
              <line x1="18" y1="25" x2="18" y2="34" stroke="#fde047" strokeWidth="2" />
              <line x1="2" y1="18" x2="11" y2="18" stroke="#fde047" strokeWidth="2" />
              <line x1="25" y1="18" x2="34" y2="18" stroke="#fde047" strokeWidth="2" />
              <circle cx="18" cy="18" r="2.2" fill="#ef4444" />
            </svg>
          </div>
        )}

        {/* Braided Flying Rope Ring */}
        {throwingRing && (
          <div
            style={{ left: `${throwingRing.x}%`, top: `${throwingRing.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-all duration-300 ${
              throwingRing.inFlight ? 'scale-125' : throwingRing.hit ? 'scale-95' : 'scale-75 opacity-80'
            }`}
          >
            <svg viewBox="0 0 64 28" className="w-16 h-7 drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]">
              <ellipse
                cx="32"
                cy="14"
                rx="26"
                ry="9"
                fill="none"
                stroke={throwingRing.hit ? '#34d399' : '#fbbf24'}
                strokeWidth="6"
              />
              <ellipse
                cx="32"
                cy="14"
                rx="26"
                ry="9"
                fill="none"
                stroke="#fffbeb"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
            </svg>
          </div>
        )}

        {/* Power Sweet-Spot Gauge */}
        <div className="relative z-10 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-amber-100/90 tabular-nums">
            <span>{isBn ? 'থ্রো পাওয়ার (সবুজ জোন: ৪০–৮২%)' : 'Throw Power (Sweet Zone: 40–82%)'}</span>
            <span>{Math.round(power)}%</span>
          </div>
          <div className="relative h-3.5 rounded-full bg-black/60 border border-amber-300/25 overflow-hidden shadow-inner">
            <div className="absolute inset-y-0 left-[40%] w-[42%] bg-emerald-500/35 border-x border-emerald-300/75" />
            <div
              style={{ width: `${power}%` }}
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-200"
            />
          </div>
        </div>
      </div>

      {/* Ring Stack + Toss Button */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {phase === 'playing' ? (
          <>
            <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-300/20">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-5 h-2.5 rounded-full border-2 ${
                    i < ringsLeft ? 'border-amber-300 bg-amber-400/20' : 'border-white/15 opacity-30'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={Boolean(throwingRing)}
              onClick={handleToss}
              className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
            >
              {isBn ? `রিং ছুড়ুন (${ringsLeft} বাকি)` : `Toss Ring (${ringsLeft} left)`}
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
