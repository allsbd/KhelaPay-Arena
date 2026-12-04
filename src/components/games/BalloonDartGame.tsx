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

interface BalloonItem {
  id: number;
  kind: 'gold' | 'gem' | 'normal' | 'dud';
  pts: number;
  lightHex: string;
  mainHex: string;
  darkHex: string;
  popped: boolean;
}

function buildBalloons(winRate: number): BalloonItem[] {
  const dudCount = winRate >= 65 ? 4 : winRate <= 35 ? 1 : 2;
  const pool: BalloonItem['kind'][] = [
    'gold',
    'gold',
    'gem',
    'gem',
    ...Array(dudCount).fill('dud'),
    ...Array(15 - 4 - dudCount).fill('normal')
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const normalPalettes = [
    { lightHex: '#fda4af', mainHex: '#f43f5e', darkHex: '#9f1239' },
    { lightHex: '#93c5fd', mainHex: '#3b82f6', darkHex: '#1d4ed8' },
    { lightHex: '#6ee7b7', mainHex: '#10b981', darkHex: '#047857' },
    { lightHex: '#d8b4fe', mainHex: '#a855f7', darkHex: '#6b21a8' }
  ];
  return pool.map((kind, id) => {
    const pal =
      kind === 'gold'
        ? { lightHex: '#fef08a', mainHex: '#f59e0b', darkHex: '#b45309' }
        : kind === 'gem'
          ? { lightHex: '#a5f3fc', mainHex: '#06b6d4', darkHex: '#0e7490' }
          : normalPalettes[id % normalPalettes.length];
    return {
      id,
      kind,
      pts: kind === 'gold' ? 35 : kind === 'gem' ? 25 : kind === 'dud' ? -15 : 15,
      ...pal,
      popped: false
    };
  });
}

const BalloonSvg: React.FC<{ b: BalloonItem }> = ({ b }) => (
  <svg viewBox="0 0 64 78" className="w-12 h-14 sm:w-14 sm:h-16 drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]">
    <defs>
      <radialGradient id={`bln-${b.id}`} cx="34%" cy="30%" r="70%">
        <stop offset="0%" stopColor={b.lightHex} />
        <stop offset="52%" stopColor={b.mainHex} />
        <stop offset="100%" stopColor={b.darkHex} />
      </radialGradient>
    </defs>
    {/* String */}
    <path d="M32 58 Q28 65 33 71 T30 77" fill="none" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="1.4" />
    {/* Knot */}
    <polygon points="28,58 36,58 32,53" fill={b.darkHex} />
    {/* Latex Body */}
    <path
      d="M32 6 C46 6 54 16 54 30 C54 44 42 54 32 55 C22 54 10 44 10 30 C10 16 18 6 32 6 Z"
      fill={`url(#bln-${b.id})`}
      stroke="rgba(255,255,255,0.35)"
      strokeWidth="1.2"
    />
    {/* Glossy Highlight */}
    <ellipse cx="22" cy="21" rx="4.5" ry="9" transform="rotate(-20 22 21)" fill="#ffffff" opacity="0.55" />
    <circle cx="19" cy="33" r="2" fill="#ffffff" opacity="0.4" />
  </svg>
);

export const BalloonDartGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [balloons, setBalloons] = useState<BalloonItem[]>(() => buildBalloons(botWinRatePercent));
  const [dartsLeft, setDartsLeft] = useState(5);
  const [score, setScore] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const resetRound = useCallback(() => {
    soundFx.click();
    setBalloons(buildBalloons(winRateRef.current));
    setDartsLeft(5);
    setScore(0);
    setActiveIdx(0);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? '৫টি ডার্ট দিয়ে বেলুন ফাটান! ৮৫+ পয়েন্ট পেলে জয়।'
        : 'Pop 5 balloons on the corkboard wall! Score 85+ pts to win.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const ms = winRateRef.current >= 65 ? 240 : 320;
    const t = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % 15);
    }, ms);
    return () => window.clearInterval(t);
  }, [phase]);

  const finishGame = useCallback(
    (finalScore: number) => {
      setPhase('ended');
      const baseMult = finalScore >= 120 ? 2.4 : finalScore >= 85 ? 1.8 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      if (baseMult > 0) {
        soundFx.win();
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `বেলুন ডার্ট জয়! স্কোর ${finalScore} · ৳${payout.toFixed(0)} (${mult}x)`
            : `Balloon Dart Victory! Score ${finalScore} · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({ payout, score: finalScore, outcome: 'win' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `স্কোর ${finalScore} (৮৫+ প্রয়োজন ছিল)।`
            : `Scored ${finalScore} pts (needed 85+ to win).`
        );
        setSettling(true);
        void onFinishRound({ payout: 0, score: Math.max(0, finalScore), outcome: 'loss' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const handlePop = (idx: number) => {
    if (phase !== 'playing' || dartsLeft <= 0) return;
    const target = balloons[idx];
    if (!target || target.popped) return;

    const nextDarts = dartsLeft - 1;
    const nextScore = Math.max(0, score + target.pts);
    if (target.pts > 0) soundFx.ding();
    else soundFx.lose();

    setBalloons((prev) => prev.map((b) => (b.id === idx ? { ...b, popped: true } : b)));
    setScore(nextScore);
    setDartsLeft(nextDarts);
    setStatusMsg(
      target.kind === 'dud'
        ? isBn ? 'ফাঁকা বেলুন (-১৫ পয়েন্ট)!' : 'Dud balloon (-15 pts)!'
        : isBn ? `+${target.pts} পয়েন্ট!` : `+${target.pts} pts popped!`
    );

    if (nextDarts <= 0) {
      finishGame(nextScore);
    }
  };

  const maxMult = Number((2.4 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'বেলুন ডার্ট ওয়াল (Balloon Dart)' : 'Balloon Dart Wall Stall'}
      subtitle={isBn ? '৫টি ডার্ট দিয়ে গোপন গোল্ড/জেম বেলুন খুঁজুন · ৮৫+ পয়েন্টে জয়' : 'Throw 5 feathered darts at the balloon board · 85+ pts wins'}
      theme="carnival_royal"
      gameId="balloon_dart"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {isBn ? 'স্কোর:' : 'Score:'} {score} · {isBn ? 'ডার্ট:' : 'Darts:'} {dartsLeft}
        </div>
      }
    >
      {/* Corkboard Wall */}
      <div
        className="grid grid-cols-5 gap-2.5 p-4 rounded-2xl border-4 border-[#6c3f1d] shadow-[inset_0_8px_28px_rgba(0,0,0,0.7)]"
        style={{
          backgroundColor: '#3e2414',
          backgroundImage: 'radial-gradient(rgba(245,158,11,0.12) 1px, transparent 1px)',
          backgroundSize: '10px 10px'
        }}
      >
        {balloons.map((b, idx) => {
          const isScanner = phase === 'playing' && activeIdx === idx && !b.popped;
          return (
            <button
              key={b.id}
              type="button"
              disabled={phase !== 'playing' || b.popped}
              onClick={() => handlePop(idx)}
              className={`relative h-20 sm:h-22 rounded-xl flex flex-col items-center justify-center transition-all cursor-crosshair disabled:cursor-default ${
                b.popped
                  ? 'bg-black/45 border border-amber-900/60'
                  : `hover:scale-110 ${isScanner ? 'ring-2 ring-amber-300/90 bg-amber-300/10' : 'hover:bg-white/5'}`
              }`}
            >
              {b.popped ? (
                <div className="flex flex-col items-center justify-center">
                  {/* Popped Feathered Dart Pin */}
                  <svg viewBox="0 0 36 36" className="w-7 h-7">
                    <line x1="8" y1="28" x2="26" y2="10" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
                    <polygon points="24,8 30,6 28,12" fill="#f59e0b" />
                    <polygon points="7,29 14,26 11,22" fill="#ef4444" />
                  </svg>
                  <span className={`font-mono text-xs font-extrabold tabular-nums ${b.pts > 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                    {b.pts > 0 ? `+${b.pts}` : b.pts}
                  </span>
                </div>
              ) : (
                <BalloonSvg b={b} />
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Dart Quiver & Reset */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {phase === 'playing' ? (
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-black/45 border border-amber-300/20 text-xs text-amber-100">
            <span>{isBn ? 'বাকি ডার্ট:' : 'Darts in hand:'}</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`inline-block w-2 h-5 rounded-t-full ${
                    i < dartsLeft ? 'bg-gradient-to-t from-rose-500 to-amber-300 shadow' : 'bg-white/10'
                  }`}
                />
              ))}
            </div>
          </div>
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
