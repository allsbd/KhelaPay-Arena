import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { Crosshair, RotateCcw } from 'lucide-react';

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

interface GalleryTarget {
  id: number;
  lane: 0 | 1;
  kind: 'golden_duck' | 'bullseye' | 'decoy_bomb';
  xPct: number;
  dir: 1 | -1;
  speed: number;
  hit: boolean;
}

function buildTargets(winRate: number): GalleryTarget[] {
  const speedScale = 0.85 + winRate / 180;
  return [
    { id: 1, lane: 0, kind: 'golden_duck', xPct: 15, dir: 1, speed: 1.55 * speedScale, hit: false },
    { id: 2, lane: 0, kind: 'bullseye', xPct: 48, dir: -1, speed: 1.85 * speedScale, hit: false },
    { id: 3, lane: 0, kind: 'decoy_bomb', xPct: 78, dir: 1, speed: 1.45 * speedScale, hit: false },
    { id: 4, lane: 0, kind: 'golden_duck', xPct: 88, dir: -1, speed: 2.0 * speedScale, hit: false },
    { id: 5, lane: 1, kind: 'bullseye', xPct: 22, dir: 1, speed: 1.7 * speedScale, hit: false },
    { id: 6, lane: 1, kind: 'decoy_bomb', xPct: 44, dir: -1, speed: 1.5 * speedScale, hit: false },
    { id: 7, lane: 1, kind: 'golden_duck', xPct: 68, dir: 1, speed: 2.1 * speedScale, hit: false },
    { id: 8, lane: 1, kind: 'bullseye', xPct: 86, dir: -1, speed: 1.75 * speedScale, hit: false }
  ];
}

const DuckTargetSvg: React.FC<{ dir: 1 | -1 }> = ({ dir }) => (
  <svg
    viewBox="0 0 56 48"
    className="w-11 h-9 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]"
    style={{ transform: dir === -1 ? 'scaleX(-1)' : undefined }}
  >
    {/* Wood dowel */}
    <rect x="26" y="36" width="4" height="12" fill="#92400e" />
    {/* Body */}
    <ellipse cx="26" cy="30" rx="18" ry="11" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.2" />
    {/* Wing */}
    <ellipse cx="22" cy="30" rx="9" ry="5.5" fill="#d97706" stroke="#fde68a" strokeOpacity="0.6" strokeWidth="1" />
    {/* Head */}
    <circle cx="35" cy="16" r="10" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.2" />
    {/* Bullseye spot on body */}
    <circle cx="24" cy="30" r="4" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />
    {/* Eye */}
    <circle cx="38" cy="14" r="2" fill="#0f172a" />
    <circle cx="38.6" cy="13.4" r="0.7" fill="#fff" />
    {/* Orange Beak */}
    <polygon points="44,14 54,17 44,21" fill="#ea580c" stroke="#fed7aa" strokeWidth="0.8" />
  </svg>
);

const BullseyeTargetSvg: React.FC = () => (
  <svg viewBox="0 0 48 52" className="w-10 h-10 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]">
    <rect x="22" y="38" width="4" height="14" fill="#92400e" />
    <circle cx="24" cy="22" r="18" fill="#ef4444" stroke="#fff" strokeWidth="3" />
    <circle cx="24" cy="22" r="11" fill="#fff" />
    <circle cx="24" cy="22" r="5" fill="#dc2626" />
    <circle cx="24" cy="22" r="2" fill="#fde047" />
  </svg>
);

const BombDecoySvg: React.FC = () => (
  <svg viewBox="0 0 48 52" className="w-10 h-10 drop-shadow-[0_3px_5px_rgba(0,0,0,0.75)]">
    <rect x="22" y="40" width="4" height="12" fill="#78350f" />
    <rect x="21" y="10" width="6" height="6" rx="1" fill="#475569" />
    <path d="M24 10 Q28 4 34 5" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    <circle cx="35" cy="5" r="3" fill="#f97316" />
    <circle cx="35" cy="5" r="1.5" fill="#fef08a" />
    <circle cx="24" cy="27" r="14" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
    <ellipse cx="19" cy="22" rx="3.5" ry="5" transform="rotate(-25 19 22)" fill="#94a3b8" opacity="0.45" />
    <text x="24" y="31" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fb7185">
      ✕
    </text>
  </svg>
);

export const DuckShootGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [targets, setTargets] = useState<GalleryTarget[]>(() => buildTargets(clampBotWinRate(botWinRatePercent)));
  const [score, setScore] = useState(0);
  const [ammo, setAmmo] = useState(10);
  const [timeLeft, setTimeLeft] = useState(18);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const finishedRef = useRef(false);
  const respawnTimersRef = useRef<number[]>([]);
  const scoreRef = useRef(0);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      respawnTimersRef.current.forEach((id) => window.clearTimeout(id));
      respawnTimersRef.current = [];
    };
  }, []);

  const conclude = useCallback(
    (finalScore: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase('ended');
      const baseMult = finalScore >= 130 ? 2.4 : finalScore >= 100 ? 1.85 : finalScore >= 75 ? 1.3 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = baseMult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (baseMult > 0) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `চমৎকার নিশানা! স্কোর ${finalScore} · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Sharpshooter! Score ${finalScore} · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `মোট ${finalScore} পয়েন্ট (পুরস্কার পেতে কমপক্ষে ৭৫+ পয়েন্ট প্রয়োজন)।`
            : `Scored ${finalScore} pts (need 75+ pts to win).`
        );
      }

      setSettling(true);
      void onFinishRound({
        payout,
        score: Math.max(0, finalScore),
        outcome: baseMult > 0 ? 'win' : 'loss'
      }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const resetRound = useCallback(() => {
    respawnTimersRef.current.forEach((id) => window.clearTimeout(id));
    respawnTimersRef.current = [];
    soundFx.click();
    finishedRef.current = false;
    scoreRef.current = 0;
    setTargets(buildTargets(winRateRef.current));
    setScore(0);
    setAmmo(10);
    setTimeLeft(18);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'চলমান হাঁস ও টার্গেটে ক্লিক করে গুলি করুন! বোমা এড়িয়ে ৭৫+ পয়েন্ট করুন।'
        : 'Shoot moving ducks (+30) & bullseyes (+20)! Avoid iron bombs (-15) and hit 75+ pts.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTargets((prev) =>
        prev.map((t) => {
          let nextX = t.xPct + t.dir * t.speed;
          let nextDir = t.dir;
          if (nextX >= 92) {
            nextX = 92;
            nextDir = -1;
          } else if (nextX <= 8) {
            nextX = 8;
            nextDir = 1;
          }
          return { ...t, xPct: nextX, dir: nextDir };
        })
      );
    }, 40);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const countdown = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdown);
          conclude(scoreRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(countdown);
  }, [conclude, phase]);

  const handleShootTarget = (target: GalleryTarget) => {
    if (phase !== 'playing' || target.hit || ammo <= 0) return;

    const delta = target.kind === 'golden_duck' ? 30 : target.kind === 'bullseye' ? 20 : -15;
    if (delta > 0) soundFx.ding();
    else soundFx.lose();

    const nextScore = Math.max(0, scoreRef.current + delta);
    scoreRef.current = nextScore;
    setScore(nextScore);

    const nextAmmo = ammo - 1;
    setAmmo(nextAmmo);

    setTargets((prev) => prev.map((t) => (t.id === target.id ? { ...t, hit: true } : t)));
    const tid = window.setTimeout(() => {
      if (!mountedRef.current || finishedRef.current) return;
      setTargets((prev) =>
        prev.map((t) =>
          t.id === target.id
            ? {
                ...t,
                hit: false,
                xPct: t.dir === 1 ? 8 : 92
              }
            : t
        )
      );
    }, 450);
    respawnTimersRef.current.push(tid);

    setStatusMsg(
      delta > 0
        ? isBn
          ? `+${delta} পয়েন্ট হিট!`
          : `Direct Hit! +${delta} pts`
        : isBn
          ? 'ওহো! বোমা লেগেছে (-১৫ পয়েন্ট)।'
          : 'Hit a bomb decoy! -15 pts'
    );

    if (nextAmmo <= 0) {
      conclude(nextScore);
    }
  };

  const handleMissClick = () => {
    if (phase !== 'playing' || ammo <= 0) return;
    soundFx.click();
    const nextAmmo = ammo - 1;
    setAmmo(nextAmmo);
    setStatusMsg(isBn ? 'ফাঁকা গুলি! লক্ষ্য স্থির রাখুন।' : 'Missed shot! Aim directly at a target.');
    if (nextAmmo <= 0) {
      conclude(scoreRef.current);
    }
  };

  const maxMult = Number((2.4 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'টার্গেট শুটিং গ্যালারি (Duck Shoot)' : 'Carnival Duck Shoot Gallery'}
      subtitle={isBn ? '১৮ সেকেন্ডে ১০টি গুলি · ৭৫+ পয়েন্টে পুরস্কার (সর্বোচ্চ ২.৪x)' : '10 shots in 18s · Hit 75+ pts to win up to 2.4x'}
      theme="velvet_crimson"
      gameId="duck_shoot"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {score} pts · {ammo} {isBn ? 'গুলি' : 'ammo'} · {timeLeft}s
        </div>
      }
    >
      {/* Velvet Curtain & Wooden Shooting Gallery Box */}
      <div
        onClick={handleMissClick}
        className="relative rounded-2xl bg-gradient-to-b from-[#0b2733]/95 via-[#071821]/95 to-[#160b06]/95 border-2 border-amber-300/35 shadow-[inset_0_8px_28px_rgba(0,0,0,0.8)] p-4 space-y-4 overflow-hidden cursor-crosshair"
      >
        {/* Left & Right Velvet Gallery Curtains */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-rose-900 to-rose-700/0 opacity-85" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-rose-900 to-rose-700/0 opacity-85" />

        {/* Legend with mini vector badges */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-amber-100/90 pointer-events-none px-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              {isBn ? 'হাঁস +৩০' : 'Duck +30'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-white inline-block" />
              {isBn ? 'টার্গেট +২০' : 'Bullseye +20'}
            </span>
          </div>
          <span className="text-rose-300 inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700 border border-rose-400 inline-block" />
            {isBn ? 'বোমা -১৫' : 'Bomb -15'}
          </span>
        </div>

        {/* 2 Tiered Wooden Conveyor Wave Tracks */}
        {[0, 1].map((lane) => (
          <div
            key={lane}
            className="relative h-24 rounded-xl bg-gradient-to-b from-slate-950/60 via-cyan-950/40 to-cyan-900/50 border border-amber-400/20 overflow-hidden"
          >
            {targets
              .filter((t) => t.lane === lane)
              .map((target) => (
                <button
                  key={target.id}
                  type="button"
                  disabled={target.hit || phase !== 'playing'}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleShootTarget(target);
                  }}
                  style={{ left: `${target.xPct}%` }}
                  className={`absolute bottom-4 -translate-x-1/2 flex flex-col items-center justify-end transition-transform duration-150 cursor-crosshair ${
                    target.hit ? 'opacity-15 scale-y-0 origin-bottom' : 'hover:scale-110'
                  }`}
                >
                  {target.kind === 'golden_duck' ? (
                    <DuckTargetSvg dir={target.dir} />
                  ) : target.kind === 'bullseye' ? (
                    <BullseyeTargetSvg />
                  ) : (
                    <BombDecoySvg />
                  )}
                </button>
              ))}

            {/* Painted Carnival Water Wave Strip + Wood Rail */}
            <div className="pointer-events-none absolute bottom-2 inset-x-0 h-3 bg-cyan-500/35 border-t border-cyan-300/40" />
            <div className="pointer-events-none absolute bottom-0 inset-x-0 h-2.5 bg-gradient-to-b from-[#8b4c21] to-[#4a220a] border-t border-amber-300/30" />
          </div>
        ))}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-200/80 pointer-events-none">
          <Crosshair className="w-3.5 h-3.5 text-amber-300" />
          <span>{isBn ? 'চলমান হাঁস ও টার্গেটের উপর ট্যাপ করে শট নিন' : 'Click directly onto any moving duck or bullseye'}</span>
        </div>
      </div>

      {phase === 'ended' && stake === 0 && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            disabled={settling}
            onClick={resetRound}
            className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {isBn ? 'আবার খেলুন' : 'Play Again'}
          </button>
        </div>
      )}

      <StallStatusStrip message={statusMsg} active={phase === 'playing'} />
    </StallBoothShell>
  );
};
