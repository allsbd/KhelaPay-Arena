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

const CAN_ROWS = [
  [{ id: 0 }],
  [{ id: 1 }, { id: 2 }],
  [{ id: 3 }, { id: 4 }, { id: 5 }],
  [{ id: 6 }, { id: 7 }, { id: 8 }, { id: 9 }]
];

const TinCanSvg: React.FC<{ fallen: boolean; index: number }> = ({ fallen, index }) => (
  <svg
    viewBox="0 0 42 54"
    className={`w-9 h-11 sm:w-10 sm:h-12 transition-all duration-300 ${
      fallen
        ? `opacity-45 translate-y-2 ${index % 2 === 0 ? 'rotate-[72deg] -translate-x-2' : '-rotate-[68deg] translate-x-2'}`
        : 'drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]'
    }`}
  >
    <defs>
      <linearGradient id={`canBody-${index}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#dc2626" />
        <stop offset="35%" stopColor="#f87171" />
        <stop offset="75%" stopColor="#b91c1c" />
        <stop offset="100%" stopColor="#7f1d1d" />
      </linearGradient>
    </defs>
    {/* Can body */}
    <rect x="4" y="6" width="34" height="44" rx="4" fill={`url(#canBody-${index})`} stroke="#991b1b" strokeWidth="1" />
    {/* Metallic top & bottom rim */}
    <ellipse cx="21" cy="7" rx="17" ry="4" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
    <ellipse cx="21" cy="7" rx="13" ry="2.4" fill="#94a3b8" />
    <path d="M4 47 Q21 53 38 47" fill="none" stroke="#cbd5e1" strokeWidth="2.5" />
    {/* Gold carnival label band */}
    <rect x="4.5" y="19" width="33" height="17" fill="#fef3c7" />
    <rect x="4.5" y="19" width="33" height="3" fill="#f59e0b" />
    <rect x="4.5" y="33" width="33" height="3" fill="#f59e0b" />
    {/* Star emblem */}
    <polygon
      points="21,22 22.8,26 27,26.4 23.8,29.2 24.8,33 21,30.8 17.2,33 18.2,29.2 15,26.4 19.2,26"
      fill="#dc2626"
    />
  </svg>
);

export const CanKnockdownGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [fallen, setFallen] = useState<boolean[]>(Array(10).fill(false));
  const [ballsLeft, setBallsLeft] = useState(3);
  const [aimX, setAimX] = useState(50);
  const [throwing, setThrowing] = useState(false);
  const [ballFlight, setBallFlight] = useState<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const dirRef = useRef(1);
  const mountedRef = useRef(true);
  const throwTimerRef = useRef<number | null>(null);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (throwTimerRef.current) window.clearTimeout(throwTimerRef.current);
    };
  }, []);

  const resetRound = useCallback(() => {
    if (throwTimerRef.current) window.clearTimeout(throwTimerRef.current);
    soundFx.click();
    setFallen(Array(10).fill(false));
    setBallsLeft(3);
    setAimX(50);
    setThrowing(false);
    setBallFlight(null);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? '৩টি বল দিয়ে ১০টি টিন ক্যানের পিরামিড ফেলে দিন! ৭+ ক্যান ফেললে জয়।'
        : 'Knock down the 10-can pyramid with 3 throws! Drop 7+ cans to win.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing' || throwing) return;
    const speed = 2.6 + (winRateRef.current - 50) / 50;
    const t = window.setInterval(() => {
      setAimX((prev) => {
        let next = prev + dirRef.current * speed;
        if (next >= 88) {
          next = 88;
          dirRef.current = -1;
        } else if (next <= 12) {
          next = 12;
          dirRef.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(t);
  }, [phase, throwing]);

  const finishGame = useCallback(
    (knockedCount: number) => {
      setPhase('ended');
      const baseMult = knockedCount === 10 ? 2.5 : knockedCount >= 7 ? 1.7 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      if (baseMult > 0) {
        soundFx.win();
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `${knockedCount}/১০ ক্যান পড়েছে! জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `${knockedCount}/10 cans toppled! Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({ payout, score: knockedCount * 20, outcome: 'win' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `মোট ${knockedCount}/১০টি ক্যান পড়েছে (৭+ প্রয়োজন)।`
            : `Only ${knockedCount}/10 cans fell (7+ required).`
        );
        setSettling(true);
        void onFinishRound({ payout: 0, score: knockedCount * 15, outcome: 'loss' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const handleThrow = () => {
    if (phase !== 'playing' || throwing || ballsLeft <= 0) return;
    setThrowing(true);
    soundFx.click();
    setBallFlight({ x: 50, y: 84 });

    window.requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      setBallFlight({ x: aimX, y: 40 });
    });

    throwTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const distFromCenter = Math.abs(aimX - 50);
      const nextFallen = [...fallen];
      const powerReach = distFromCenter <= 11 ? 5 : distFromCenter <= 22 ? 3 : 1;
      const biasOrder = aimX < 50 ? [6, 3, 7, 1, 4, 0, 8, 2, 5, 9] : [9, 5, 8, 2, 4, 0, 7, 1, 3, 6];
      const standing = (distFromCenter <= 11 ? [6, 7, 8, 9, 3, 4, 5, 1, 2, 0] : biasOrder).filter((id) => !nextFallen[id]);

      const toDrop = Math.min(standing.length, distFromCenter > 30 ? 0 : powerReach);
      for (let i = 0; i < toDrop; i++) {
        nextFallen[standing[i]] = true;
      }

      if (toDrop > 0) soundFx.ding();
      const totalFallen = nextFallen.filter(Boolean).length;
      const nextBalls = ballsLeft - 1;
      setFallen(nextFallen);
      setBallsLeft(nextBalls);
      setThrowing(false);
      setBallFlight(null);

      if (totalFallen === 10 || nextBalls <= 0) {
        finishGame(totalFallen);
      } else {
        setStatusMsg(
          toDrop > 0
            ? isBn
              ? `${toDrop}টি ক্যান একসাথে পড়েছে! (${totalFallen}/১০)`
              : `${toDrop} cans knocked down! (${totalFallen}/10)`
            : isBn
              ? 'বল সাইডে চলে গেছে! মাঝখানে (৫০%) লক্ষ্য করুন।'
              : 'Missed wide! Aim near the pyramid center!'
        );
      }
    }, 300);
  };

  const fallenCount = fallen.filter(Boolean).length;
  const maxMult = Number((2.5 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'টিন ক্যান নকডাউন (Can Knockdown)' : 'Tin Can Knockdown Stall'}
      subtitle={isBn ? '৩টি বলে ১০ ক্যানের পিরামিড ভাঙুন · ৭+ ক্যানে জয়' : '3 balls to topple the 10-can pyramid · 7+ cans wins'}
      theme="velvet_crimson"
      gameId="can_knockdown"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {isBn ? 'পড়েছে:' : 'Down:'} {fallenCount}/10 · {isBn ? 'বল:' : 'Balls:'} {ballsLeft}
        </div>
      }
    >
      <div className="relative rounded-2xl bg-gradient-to-b from-[#2c0d13]/90 via-[#1f090e]/85 to-[#33160a]/95 border-2 border-amber-300/30 shadow-[inset_0_8px_28px_rgba(0,0,0,0.75)] p-5 flex flex-col items-center justify-between min-h-[260px] overflow-hidden">
        {/* Tin Can Pyramid on Oak Plank */}
        <div className="relative flex flex-col items-center pt-1 z-10">
          {CAN_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center justify-center gap-1 -mb-1.5">
              {row.map((can) => (
                <TinCanSvg key={can.id} fallen={fallen[can.id]} index={can.id} />
              ))}
            </div>
          ))}
          <div className="w-64 h-4 rounded-lg bg-gradient-to-b from-[#9a5525] via-[#6b3410] to-[#3f1d06] border border-amber-300/40 shadow-[0_6px_14px_rgba(0,0,0,0.7)] mt-1" />
        </div>

        {/* Stitched Carnival Baseball Flight */}
        {ballFlight && (
          <div
            style={{ left: `${ballFlight.x}%`, top: `${ballFlight.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-all duration-200"
          >
            <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-[0_6px_10px_rgba(0,0,0,0.7)]">
              <circle cx="18" cy="18" r="15" fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
              <path d="M9 8 Q16 18 9 28" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="3 2" />
              <path d="M27 8 Q20 18 27 28" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="3 2" />
            </svg>
          </div>
        )}

        {/* Aim Slider */}
        <div className="w-full max-w-md mt-5 space-y-1.5 z-10">
          <div className="relative h-7 rounded-full bg-black/60 border border-amber-200/25 overflow-hidden flex items-center shadow-inner">
            <div className="absolute inset-y-0 left-[38%] w-[24%] bg-emerald-500/30 border-x border-emerald-300/75" />
            <div
              style={{ left: `${aimX}%` }}
              className="absolute -translate-x-1/2"
            >
              <svg viewBox="0 0 28 28" className="w-6 h-6">
                <circle cx="14" cy="14" r="10" fill="#fef3c7" stroke="#dc2626" strokeWidth="2" />
                <circle cx="14" cy="14" r="3" fill="#dc2626" />
              </svg>
            </div>
          </div>
          <div className="text-[11px] text-center text-rose-100/85 font-mono">
            {isBn ? 'মাঝখানের সবুজ স্ট্রাইক জোনে ক্লিক করে বল ছুড়ুন' : 'Fire when the ball crosses the center green strike zone'}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {phase === 'playing' ? (
          <>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-white/15">
              {Array.from({ length: 3 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full border ${
                    idx < ballsLeft ? 'bg-amber-100 border-rose-500' : 'bg-white/10 border-white/15 opacity-30'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={throwing}
              onClick={handleThrow}
              className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 disabled:opacity-50 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
            >
              {isBn ? `বল ছুড়ুন (${ballsLeft} বাকি)` : `Throw Ball (${ballsLeft} left)`}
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
