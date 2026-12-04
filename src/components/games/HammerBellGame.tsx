import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { Hammer, RotateCcw } from 'lucide-react';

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

export const HammerBellGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [needle, setNeedle] = useState(20);
  const [swingsLeft, setSwingsLeft] = useState(3);
  const [bestPower, setBestPower] = useState(0);
  const [puckHeight, setPuckHeight] = useState(0);
  const [bellRinging, setBellRinging] = useState(false);
  const [malletDown, setMalletDown] = useState(false);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);
  const dirRef = useRef(1);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, []);

  const resetRound = useCallback(() => {
    clearTimers();
    soundFx.click();
    dirRef.current = 1;
    setNeedle(20);
    setSwingsLeft(3);
    setBestPower(0);
    setPuckHeight(0);
    setBellRinging(false);
    setMalletDown(false);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'মিটার ৯০%+ সোনালী জোনে উঠলেই হাতুড়ি মারুন! ৩টি সুযোগ পাবেন।'
        : 'Strike the anvil when the meter enters the 90%+ Gold Bell Zone! Best of 3 swings.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const speedFactor = 1 + (winRateRef.current - 50) / 110;
    const interval = window.setInterval(() => {
      setNeedle((prev) => {
        let next = prev + dirRef.current * 4.4 * speedFactor;
        if (next >= 100) {
          next = 100;
          dirRef.current = -1;
        } else if (next <= 5) {
          next = 5;
          dirRef.current = 1;
        }
        return next;
      });
    }, 28);
    return () => window.clearInterval(interval);
  }, [phase]);

  const settleBest = useCallback(
    (topPower: number) => {
      setPhase('ended');
      const baseMult = topPower >= 90 ? 2.5 : topPower >= 75 ? 1.7 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = baseMult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (baseMult > 0) {
        soundFx.win();
        setStatusMsg(
          topPower >= 90
            ? isBn
              ? `ঢং! বেল বেজেছে (${Math.round(topPower)}%) · জয় ৳${payout.toFixed(0)} (${mult}x)!`
              : `CLANG! Bell Rung at ${Math.round(topPower)}% · Won ৳${payout.toFixed(0)} (${mult}x)!`
            : isBn
              ? `শক্তিশালী আঘাত (${Math.round(topPower)}%) · জয় ৳${payout.toFixed(0)} (${mult}x)!`
              : `High Strike ${Math.round(topPower)}% · Won ৳${payout.toFixed(0)} (${mult}x)!`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `সর্বোচ্চ শক্তি ${Math.round(topPower)}% — কমপক্ষে ৭৫% প্রয়োজন ছিল।`
            : `Peak power was ${Math.round(topPower)}% (needed 75%+ to cash out).`
        );
      }

      setSettling(true);
      void onFinishRound({
        payout,
        score: Math.round(topPower),
        outcome: baseMult > 0 ? 'win' : 'loss'
      }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const handleSwing = () => {
    if (phase !== 'playing' || swingsLeft <= 0) return;
    const hitPower = Math.round(needle);
    setMalletDown(true);
    setPuckHeight(hitPower);

    const malletTid = window.setTimeout(() => {
      if (mountedRef.current) setMalletDown(false);
    }, 220);
    timersRef.current.push(malletTid);

    if (hitPower >= 90) {
      soundFx.ding();
      setBellRinging(true);
    } else if (hitPower >= 75) {
      soundFx.ding();
    } else {
      soundFx.click();
    }

    const nextBest = Math.max(bestPower, hitPower);
    setBestPower(nextBest);
    const remaining = swingsLeft - 1;
    setSwingsLeft(remaining);

    if (hitPower >= 90) {
      const tid = window.setTimeout(() => {
        if (mountedRef.current) settleBest(nextBest);
      }, 460);
      timersRef.current.push(tid);
      return;
    }

    if (remaining <= 0) {
      const tid = window.setTimeout(() => {
        if (mountedRef.current) settleBest(nextBest);
      }, 460);
      timersRef.current.push(tid);
    } else {
      setStatusMsg(
        isBn
          ? `আঘাত: ${hitPower}% · আরও ${remaining}টি সুযোগ বাকি (সেরা: ${nextBest}%)`
          : `Strike: ${hitPower}% · ${remaining} swings left (Best: ${nextBest}%)`
      );
    }
  };

  const maxMult = Number((2.5 * payoutScale).toFixed(2));
  const puckY = 232 - (puckHeight / 100) * 168;

  return (
    <StallBoothShell
      title={isBn ? 'হাতুড়ি বেল স্ট্রাইকার (Hammer Bell)' : 'High-Striker Hammer Bell'}
      subtitle={isBn ? 'হাতুড়ি মেরে ঘন্টা বাজান · ৯০%+ এ ২.৫x জয়!' : 'Ring the top brass bell at 90%+ for 2.5x · 75%+ wins 1.7x'}
      theme="amber_wood"
      gameId="hammer_bell"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {isBn ? 'সেরা:' : 'Best:'} {bestPower}% · {swingsLeft} {isBn ? 'বাকি' : 'left'}
        </div>
      }
    >
      <div className="grid sm:grid-cols-2 gap-5 items-center rounded-2xl bg-black/45 border border-amber-300/25 shadow-[inset_0_8px_28px_rgba(0,0,0,0.75)] p-5">
        {/* Authentic Carnival High-Striker Wooden Tower & Swinging Mallet */}
        <div className="flex flex-col items-center justify-center">
          <svg viewBox="0 0 260 295" className="w-56 h-60 drop-shadow-[0_12px_20px_rgba(0,0,0,0.75)]">
            {/* Ringing Sound Arcs */}
            {bellRinging && (
              <g stroke="#fde047" strokeWidth="2.5" fill="none" strokeLinecap="round">
                <path d="M88 30 Q74 44 88 58" />
                <path d="M172 30 Q186 44 172 58" />
                <circle cx="130" cy="44" r="36" strokeOpacity="0.65" strokeDasharray="5 4" />
              </g>
            )}

            {/* Brass Dome Bell */}
            <path
              d="M96 58 C96 24 164 24 164 58 Z"
              fill={bellRinging ? '#fde047' : '#f59e0b'}
              stroke="#fef3c7"
              strokeWidth="2.5"
            />
            <circle cx="130" cy="24" r="5" fill="#fef08a" stroke="#92400e" strokeWidth="1.5" />

            {/* Red & Gold Painted Tower Plank */}
            <rect x="102" y="60" width="56" height="196" rx="8" fill="#7c2d12" stroke="#fbbf24" strokeWidth="3.5" />

            {/* Zone Highlights inside Tower */}
            <rect x="115" y="64" width="30" height="18" rx="3" fill="rgba(251,191,36,0.35)" />
            <rect x="115" y="82" width="30" height="26" rx="3" fill="rgba(16,185,129,0.28)" />

            {/* Scale Tick Marks */}
            {[25, 50, 75, 90].map((pct) => {
              const ty = 240 - (pct / 100) * 168;
              return (
                <g key={pct}>
                  <line x1="104" y1={ty} x2="114" y2={ty} stroke="#fde68a" strokeWidth="1.6" />
                  <line x1="146" y1={ty} x2="156" y2={ty} stroke="#fde68a" strokeWidth="1.6" />
                </g>
              );
            })}

            {/* Central Iron Rail */}
            <rect x="122" y="66" width="16" height="182" rx="6" fill="#1c1917" stroke="#57534e" strokeWidth="1" />

            {/* Sliding Brass Puck */}
            <rect
              x="114"
              y={puckY}
              width="32"
              height="14"
              rx="5"
              fill="#fbbf24"
              stroke="#fef08a"
              strokeWidth="2"
              style={{ transition: 'y 280ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />

            {/* Wooden Base & Rubber Strike Pad */}
            <ellipse cx="130" cy="266" rx="66" ry="16" fill="#92400e" stroke="#fcd34d" strokeWidth="2.5" />
            <ellipse cx="130" cy="260" rx="38" ry="9" fill="#dc2626" stroke="#fca5a5" strokeWidth="1.5" />

            {/* Heavy Wooden Carnival Mallet */}
            <g
              style={{
                transformOrigin: '45px 258px',
                transform: malletDown ? 'rotate(48deg)' : 'rotate(-14deg)',
                transition: 'transform 140ms cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <rect x="42" y="162" width="10" height="96" rx="4" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
              <rect x="18" y="140" width="58" height="28" rx="7" fill="#7c2d12" stroke="#fbbf24" strokeWidth="2" />
              <rect x="18" y="140" width="10" height="28" rx="3" fill="#fbbf24" />
              <rect x="66" y="140" width="10" height="28" rx="3" fill="#fbbf24" />
            </g>
          </svg>
          <span className="font-mono text-xs text-amber-200 tabular-nums">
            {isBn ? 'পাক উচ্চতা:' : 'Puck Height:'} {puckHeight}%
          </span>
        </div>

        {/* Timing Meter & Strike Trigger */}
        <div className="space-y-4">
          <div className="space-y-2 p-4 rounded-2xl bg-black/45 border border-amber-300/20 shadow-inner">
            <div className="flex justify-between text-xs font-mono text-amber-100 tabular-nums">
              <span>{isBn ? 'শক্তি মিটার' : 'Power Timing Bar'}</span>
              <span className="font-bold text-amber-300">{Math.round(needle)}%</span>
            </div>
            <div className="relative h-7 rounded-xl bg-slate-950 border border-white/15 overflow-hidden shadow-inner">
              <div className="absolute inset-y-0 left-[75%] w-[15%] bg-emerald-500/35 border-l border-emerald-300/60" />
              <div className="absolute inset-y-0 left-[90%] w-[10%] bg-amber-400/55 border-l border-amber-200" />
              <div
                style={{ width: `${needle}%` }}
                className="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-300"
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-300">
              <span>0%</span>
              <span className="text-emerald-300">75% (1.7x)</span>
              <span className="text-amber-300">90%+ (2.5x)</span>
            </div>
          </div>

          {phase === 'playing' ? (
            <button
              type="button"
              onClick={handleSwing}
              className="w-full min-h-[50px] rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 text-slate-950 font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Hammer className="w-5 h-5" />
              {isBn ? `হাতুড়ি মারুন (${swingsLeft} বাকি)` : `Strike Anvil (${swingsLeft} left)`}
            </button>
          ) : (
            stake === 0 && (
              <button
                type="button"
                disabled={settling}
                onClick={resetRound}
                className="w-full min-h-[48px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isBn ? 'আবার খেলুন' : 'Play Again'}
              </button>
            )
          )}
        </div>
      </div>

      <StallStatusStrip message={statusMsg} active={phase === 'playing'} />
    </StallBoothShell>
  );
};
