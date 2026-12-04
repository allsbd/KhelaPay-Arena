import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { Disc, RotateCcw } from 'lucide-react';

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

const SEGMENTS = [
  { mult: 0, label: '0x', color: '#1e293b', dark: '#0f172a' },
  { mult: 1.5, label: '1.5x', color: '#059669', dark: '#065f46' },
  { mult: 0.5, label: '0.5x', color: '#dc2626', dark: '#991b1b' },
  { mult: 2.5, label: '2.5x', color: '#d97706', dark: '#92400e' },
  { mult: 0, label: '0x', color: '#334155', dark: '#1e293b' },
  { mult: 2.0, label: '2.0x', color: '#0284c7', dark: '#075985' },
  { mult: 0.5, label: '0.5x', color: '#be123c', dark: '#881337' },
  { mult: 4.0, label: '4.0x', color: '#eab308', dark: '#a16207' }
];

export const WheelFortuneGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [phase, setPhase] = useState<'ready' | 'ended'>('ready');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const spinTimerRef = useRef<number | null>(null);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const resetRound = useCallback(() => {
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    soundFx.click();
    setSpinning(false);
    setPhase('ready');
    setStatusMsg(
      isBn
        ? 'চাকা ঘুরান — গোল্ড ৪.০x বা গ্রিন ২.৫x সেগমেন্টে থামলে জ্যাকপট!'
        : 'Spin the fairground prize wheel — land on Gold 4.0x or Emerald sectors to win!'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  const handleSpin = () => {
    if (spinning || phase !== 'ready') return;
    setSpinning(true);
    soundFx.click();

    const houseEdge = winRateRef.current;
    const weights = SEGMENTS.map((s) => {
      if (s.mult >= 2.0) return houseEdge >= 65 ? 5 : houseEdge <= 35 ? 16 : 10;
      if (s.mult >= 1.5) return 14;
      if (s.mult === 0.5) return 16;
      return houseEdge >= 65 ? 24 : 14;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let pickRoll = Math.random() * totalW;
    let targetIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      pickRoll -= weights[i];
      if (pickRoll <= 0) {
        targetIdx = i;
        break;
      }
    }

    const sliceDeg = 360 / SEGMENTS.length;
    const targetCenterAngle = targetIdx * sliceDeg + sliceDeg / 2;
    const desiredMod = (360 - targetCenterAngle) % 360;
    const baseSpins = 5 * 360;
    const delta = ((desiredMod - (rotation % 360)) + 360) % 360;
    const nextRot = rotation + baseSpins + delta;
    setRotation(nextRot);

    spinTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setSpinning(false);
      setPhase('ended');
      const seg = SEGMENTS[targetIdx];
      const mult = Number((seg.mult * payoutScale).toFixed(2));

      if (seg.mult >= 1) {
        soundFx.win();
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `চাকা থেমেছে ${seg.label}-এ! জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Wheel landed on ${seg.label}! Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({ payout, score: Math.round(mult * 100), outcome: 'win' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        const payout = seg.mult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          seg.mult > 0
            ? isBn ? `চাকা থেমেছে ${seg.label}-এ · আংশিক রিটার্ন ৳${payout.toFixed(0)}` : `Landed on ${seg.label} · Partial return ৳${payout.toFixed(0)}`
            : isBn ? 'এবার ০x ঘরে থেমেছে! আবার চেষ্টা করুন।' : 'Landed on 0x! Try another spin.'
        );
        setSettling(true);
        void onFinishRound({ payout, score: 25, outcome: 'loss' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    }, 2200);
  };

  const maxMult = Number((4.0 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'ভাগ্য চাকা স্টল (Lucky Wheel)' : 'Mela Prize Wheel Stall'}
      subtitle={isBn ? '৮-সেগমেন্ট কার্নিভাল চাকা ঘুরিয়ে ৪.০x পর্যন্ত জিতুন' : 'Spin the 8-sector fairground prize wheel for up to 4.0x'}
      theme="amber_wood"
      gameId="wheel_fortune"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
    >
      <div className="relative flex flex-col items-center justify-center py-4 rounded-2xl bg-black/40 border border-amber-300/25 shadow-[inset_0_8px_28px_rgba(0,0,0,0.7)]">
        {/* Mounted Brass & Leather Flapper Bracket */}
        <div
          className={`z-20 -mb-3 transition-transform duration-150 origin-top ${
            spinning ? '-rotate-12' : 'rotate-0'
          }`}
        >
          <svg viewBox="0 0 40 36" className="w-10 h-9 drop-shadow-[0_4px_6px_rgba(0,0,0,0.85)]">
            <rect x="10" y="0" width="20" height="10" rx="3" fill="#78350f" stroke="#fcd34d" strokeWidth="1.5" />
            <polygon points="8,8 32,8 20,34" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
            <circle cx="20" cy="10" r="3" fill="#fffbeb" />
          </svg>
        </div>

        {/* Carved Oak & Brass Studded Prize Wheel */}
        <div className="relative w-60 h-60 sm:w-68 sm:h-68">
          <svg
            viewBox="0 0 220 220"
            className="w-full h-full drop-shadow-[0_18px_28px_rgba(0,0,0,0.8)]"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 2.1s cubic-bezier(0.12, 0.88, 0.22, 1)' : 'none'
            }}
          >
            <defs>
              <radialGradient id="wheelSheen" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.25" />
              </radialGradient>
            </defs>
            {/* Outer Carved Wood & Brass Rim */}
            <circle cx="110" cy="110" r="106" fill="#5b280d" stroke="#fcd34d" strokeWidth="4" />
            <circle cx="110" cy="110" r="97" fill="#3a1705" stroke="#d97706" strokeWidth="2" />

            {/* Sectors */}
            {SEGMENTS.map((seg, i) => {
              const startA = ((i * 45 - 90) * Math.PI) / 180;
              const endA = (((i + 1) * 45 - 90) * Math.PI) / 180;
              const x1 = 110 + 94 * Math.cos(startA);
              const y1 = 110 + 94 * Math.sin(startA);
              const x2 = 110 + 94 * Math.cos(endA);
              const y2 = 110 + 94 * Math.sin(endA);
              const midA = (((i + 0.5) * 45 - 90) * Math.PI) / 180;
              const tx = 110 + 62 * Math.cos(midA);
              const ty = 110 + 62 * Math.sin(midA);
              return (
                <g key={i}>
                  <path d={`M110,110 L${x1},${y1} A94,94 0 0,1 ${x2},${y2} Z`} fill={seg.color} stroke="#fef3c7" strokeWidth="1.6" />
                  <text
                    x={tx}
                    y={ty}
                    fill={seg.mult === 4 ? '#1c1917' : '#ffffff'}
                    fontSize="12"
                    fontWeight="900"
                    fontFamily="monospace"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${i * 45 + 22.5}, ${tx}, ${ty})`}
                  >
                    {seg.label}
                  </text>
                </g>
              );
            })}

            {/* Gloss Overlay */}
            <circle cx="110" cy="110" r="94" fill="url(#wheelSheen)" pointerEvents="none" />

            {/* 16 Brass Perimeter Pegs */}
            {Array.from({ length: 16 }).map((_, idx) => {
              const ang = (idx * 22.5 * Math.PI) / 180;
              const px = 110 + 97 * Math.cos(ang);
              const py = 110 + 97 * Math.sin(ang);
              return <circle key={idx} cx={px} cy={py} r="3.4" fill="#fef08a" stroke="#78350f" strokeWidth="1" />;
            })}

            {/* Center Brass Medallion */}
            <circle cx="110" cy="110" r="21" fill="#78350f" stroke="#fde047" strokeWidth="3" />
            <circle cx="110" cy="110" r="14" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" />
            <circle cx="110" cy="110" r="5" fill="#fffbeb" />
          </svg>
        </div>
      </div>

      <div className="mt-4 flex justify-center">
        {phase === 'ready' ? (
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Disc className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? (isBn ? 'চাকা ঘুরছে...' : 'Spinning...') : isBn ? 'ভাগ্য চাকা ঘুরান' : 'Spin Prize Wheel'}
          </button>
        ) : (
          stake === 0 && (
            <button
              type="button"
              disabled={settling}
              onClick={resetRound}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'আবার ঘুরান' : 'Spin Again'}
            </button>
          )
        )}
      </div>

      <StallStatusStrip message={statusMsg} active={phase === 'ready'} />
    </StallBoothShell>
  );
};
