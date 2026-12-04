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

interface Marble {
  id: number;
  angleDeg: number;
  pts: number;
  rimHex: string;
  coreHex: string;
  swirlHex: string;
  knockedOut: boolean;
}

const INITIAL_MARBLES: Marble[] = [
  { id: 0, angleDeg: 22, pts: 30, rimHex: '#0284c7', coreHex: '#7dd3fc', swirlHex: '#e0f2fe', knockedOut: false },
  { id: 1, angleDeg: 38, pts: 40, rimHex: '#d97706', coreHex: '#fde047', swirlHex: '#fffbeb', knockedOut: false },
  { id: 2, angleDeg: 53, pts: 50, rimHex: '#059669', coreHex: '#6ee7b7', swirlHex: '#ecfdf5', knockedOut: false },
  { id: 3, angleDeg: 68, pts: 40, rimHex: '#dc2626', coreHex: '#fda4af', swirlHex: '#ffe4e6', knockedOut: false },
  { id: 4, angleDeg: 84, pts: 30, rimHex: '#7c3aed', coreHex: '#c4b5fd', swirlHex: '#f5f3ff', knockedOut: false }
];

const GlassMarbleSvg: React.FC<{ m: Marble; sizeClass?: string }> = ({ m, sizeClass = 'w-10 h-10' }) => (
  <svg viewBox="0 0 40 40" className={`${sizeClass} drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]`}>
    <defs>
      <radialGradient id={`guli-${m.id}`} cx="32%" cy="30%" r="72%">
        <stop offset="0%" stopColor={m.swirlHex} />
        <stop offset="55%" stopColor={m.coreHex} />
        <stop offset="100%" stopColor={m.rimHex} />
      </radialGradient>
    </defs>
    <circle cx="20" cy="20" r="17" fill={`url(#guli-${m.id})`} stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
    {/* Cat's-eye glass swirl */}
    <path d="M9 22 Q20 10 31 18 Q20 30 9 22 Z" fill={m.rimHex} opacity="0.55" />
    <path d="M11 20 Q20 14 29 20" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
    {/* Gloss specular spot */}
    <ellipse cx="14" cy="12" rx="4" ry="2.2" transform="rotate(-25 14 12)" fill="#ffffff" opacity="0.85" />
    <text x="20" y="34" textAnchor="middle" fontSize="8" fontWeight="900" fontFamily="monospace" fill="#0f172a">
      +{m.pts}
    </text>
  </svg>
);

export const MarbleJarGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [marbles, setMarbles] = useState<Marble[]>(INITIAL_MARBLES);
  const [shotsLeft, setShotsLeft] = useState(4);
  const [score, setScore] = useState(0);
  const [aimAngle, setAimAngle] = useState(50);
  const [strikePower, setStrikePower] = useState(50);
  const [strikerShot, setStrikerShot] = useState<{ x: number; y: number } | null>(null);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const shotTimerRef = useRef<number | null>(null);
  const aimDirRef = useRef(1);
  const powDirRef = useRef(1);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (shotTimerRef.current) window.clearTimeout(shotTimerRef.current);
    };
  }, []);

  const resetRound = useCallback(() => {
    if (shotTimerRef.current) window.clearTimeout(shotTimerRef.current);
    soundFx.click();
    setMarbles(INITIAL_MARBLES.map((m) => ({ ...m, knockedOut: false })));
    setShotsLeft(4);
    setScore(0);
    setAimAngle(50);
    setStrikePower(50);
    setStrikerShot(null);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'চলমান গাইড ও শক্তি মিলিয়ে মার্বেল/গুলি রিং থেকে বের করুন! ৩+টি আউট করলেই জয়।'
        : 'Time the aim angle & strike force to knock 3+ glass marbles out of the ring!'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing' || strikerShot) return;
    const speed = 1 + (winRateRef.current - 50) / 130;
    const timer = window.setInterval(() => {
      setAimAngle((prev) => {
        let next = prev + aimDirRef.current * 2.2 * speed;
        if (next >= 92) {
          next = 92;
          aimDirRef.current = -1;
        } else if (next <= 12) {
          next = 12;
          aimDirRef.current = 1;
        }
        return next;
      });
      setStrikePower((prev) => {
        let next = prev + powDirRef.current * 2.8 * speed;
        if (next >= 96) {
          next = 96;
          powDirRef.current = -1;
        } else if (next <= 20) {
          next = 20;
          powDirRef.current = 1;
        }
        return next;
      });
    }, 36);
    return () => window.clearInterval(timer);
  }, [phase, strikerShot]);

  const finishGame = useCallback(
    (knockedCount: number, totalPts: number) => {
      setPhase('ended');
      const baseMult = knockedCount >= 4 ? 2.4 : knockedCount >= 3 ? 1.8 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = baseMult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (baseMult > 0) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `${knockedCount}টি গুলি রিংয়ের বাইরে! জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Knocked out ${knockedCount} marbles! Won ৳${payout.toFixed(0)} (${mult}x)`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `${knockedCount}টি গুলি আউট হয়েছে (পুরস্কার পেতে কমপক্ষে ৩টি প্রয়োজন)।`
            : `Knocked out ${knockedCount} marbles (need 3+ to win).`
        );
      }

      setSettling(true);
      void onFinishRound({
        payout,
        score: totalPts,
        outcome: baseMult > 0 ? 'win' : 'loss'
      }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const handleShoot = () => {
    if (phase !== 'playing' || shotsLeft <= 0 || strikerShot) return;

    const powerInZone = strikePower >= 48 && strikePower <= 88;
    const angleTolerance = winRateRef.current >= 65 ? 6.5 : 8.5;
    const hitMarbles = powerInZone
      ? marbles.filter((m) => !m.knockedOut && Math.abs(m.angleDeg - aimAngle) <= angleTolerance)
      : [];

    setStrikerShot({ x: aimAngle, y: 84 });
    window.requestAnimationFrame(() => {
      if (mountedRef.current) setStrikerShot({ x: aimAngle, y: 42 });
    });

    shotTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setStrikerShot(null);

      let updated = marbles;
      let nextScore = score;
      if (hitMarbles.length > 0) {
        soundFx.ding();
        const hitIds = new Set(hitMarbles.map((h) => h.id));
        updated = marbles.map((m) => (hitIds.has(m.id) ? { ...m, knockedOut: true } : m));
        const pts = hitMarbles.reduce((acc, m) => acc + m.pts, 0);
        nextScore += pts;
        setMarbles(updated);
        setScore(nextScore);
        setStatusMsg(
          isBn
            ? `দারুণ শট! ${hitMarbles.length}টি মার্বেল রিংয়ের বাইরে (+${pts} পয়েন্ট)`
            : `Crisp Strike! Knocked ${hitMarbles.length} marble(s) out (+${pts} pts)`
        );
      } else {
        soundFx.click();
        setStatusMsg(
          isBn
            ? powerInZone ? 'লক্ষ্য সামান্য ফসকে গেছে!' : 'স্ট্রাইক পাওয়ার সবুজ জোনে (৪৮–৮৮%) রাখুন।'
            : powerInZone ? 'Just grazed past! Align with a marble.' : 'Strike inside the 48–88% sweet zone.'
        );
      }

      const remainingShots = shotsLeft - 1;
      setShotsLeft(remainingShots);
      const totalKnocked = updated.filter((m) => m.knockedOut).length;
      if (totalKnocked === marbles.length || remainingShots <= 0) {
        finishGame(totalKnocked, nextScore);
      }
    }, 220);
  };

  const maxMult = Number((2.4 * payoutScale).toFixed(2));
  const knockedTotal = marbles.filter((m) => m.knockedOut).length;

  return (
    <StallBoothShell
      title={isBn ? 'গুলি ও মার্বেল রিং (Marble Strike)' : 'Carnival Marble Strike Ring'}
      subtitle={isBn ? '৪ শটে কমপক্ষে ৩টি মার্বেল রিং থেকে বের করুন (২.৪x পর্যন্ত)' : 'Knock 3+ glass marbles outside the ring in 4 shots (up to 2.4x)'}
      theme="midway_teal"
      gameId="marble_jar"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-emerald-300/25 text-emerald-200 font-bold tabular-nums">
          {knockedTotal}/5 {isBn ? 'আউট' : 'Out'} · {shotsLeft} {isBn ? 'শট' : 'shots'}
        </div>
      }
    >
      {/* Terracotta Courtyard Ring Arena */}
      <div className="rounded-2xl bg-[radial-gradient(ellipse_at_center,#12393d_0%,#061a1e_100%)] border-2 border-teal-300/30 shadow-[inset_0_8px_28px_rgba(0,0,0,0.8)] p-5 space-y-5">
        <div className="relative h-48 rounded-full max-w-sm mx-auto border-[5px] border-dashed border-amber-300/75 bg-[radial-gradient(circle_at_center,#3b2514_0%,#1c1108_100%)] shadow-[inset_0_8px_22px_rgba(0,0,0,0.85)] flex items-center justify-center overflow-hidden">
          {marbles.map((m) => (
            <div
              key={m.id}
              style={{ left: `${m.angleDeg}%` }}
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-300 ${
                m.knockedOut ? 'opacity-20 -translate-y-16 scale-75' : 'opacity-100 scale-100'
              }`}
            >
              <GlassMarbleSvg m={m} />
            </div>
          ))}

          {/* Moving Shooter Dotted Line & Crystal Striker */}
          {phase === 'playing' && !strikerShot && (
            <div
              style={{ left: `${aimAngle}%` }}
              className="absolute bottom-2.5 -translate-x-1/2 pointer-events-none flex flex-col items-center"
            >
              <div className="w-0.5 h-16 border-l-2 border-dashed border-amber-300/85" />
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-white via-cyan-200 to-cyan-600 border border-white shadow-[0_0_10px_rgba(103,232,249,0.9)]" />
            </div>
          )}

          {strikerShot && (
            <div
              style={{ left: `${strikerShot.x}%`, top: `${strikerShot.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gradient-to-br from-white via-cyan-200 to-cyan-600 border border-white shadow-[0_0_16px_rgba(103,232,249,1)] transition-all duration-200 z-20"
            />
          )}
        </div>

        {/* Strike Power Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono text-teal-100 tabular-nums">
            <span>{isBn ? 'স্ট্রাইক পাওয়ার (সবুজ জোন: ৪৮–৮৮%)' : 'Strike Force (Sweet Zone: 48–88%)'}</span>
            <span className="font-bold text-amber-300">{Math.round(strikePower)}%</span>
          </div>
          <div className="relative h-4 rounded-full bg-black/60 border border-white/15 overflow-hidden shadow-inner">
            <div className="absolute inset-y-0 left-[48%] w-[40%] bg-emerald-500/40 border-x border-emerald-300" />
            <div
              style={{ width: `${strikePower}%` }}
              className="h-full bg-gradient-to-r from-teal-400 to-amber-300"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex justify-center">
        {phase === 'playing' ? (
          <button
            type="button"
            disabled={Boolean(strikerShot)}
            onClick={handleShoot}
            className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
          >
            {isBn ? `মার্বেল শট নিন (${shotsLeft} বাকি)` : `Strike Marble (${shotsLeft} left)`}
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
              {isBn ? 'আবার খেলুন' : 'Play Again'}
            </button>
          )
        )}
      </div>

      <StallStatusStrip message={statusMsg} active={phase === 'playing'} />
    </StallBoothShell>
  );
};
