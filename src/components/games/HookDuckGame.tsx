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

interface PondDuck {
  id: number;
  pts: number;
  picked: boolean;
}

function createPondDucks(winRate: number): PondDuck[] {
  const pool = winRate >= 65 ? [10, 15, 25, 30, 40, 50] : [15, 25, 30, 35, 45, 55];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.map((pts, id) => ({ id, pts, picked: false }));
}

const PondDuckSvg: React.FC<{ picked: boolean; id: number; pts: number; revealPts: boolean }> = ({
  picked,
  id,
  pts,
  revealPts
}) => (
  <svg viewBox="0 0 74 70" className="w-16 h-16 drop-shadow-[0_6px_8px_rgba(0,0,0,0.5)]">
    {/* Water Ripple Rings */}
    <ellipse cx="37" cy="58" rx="28" ry="6" fill="none" stroke="#67e8f9" strokeOpacity={picked ? 0.25 : 0.6} strokeWidth="1.5" />
    {/* Brass Top Hook Loop */}
    <circle cx="43" cy="11" r="5" fill="none" stroke="#fef08a" strokeWidth="2.5" />
    {/* Duck Body */}
    <path
      d="M14 42 C14 32 24 30 34 32 C42 32 54 34 56 44 C56 54 44 56 32 56 C18 56 12 50 14 42 Z"
      fill={picked ? '#34d399' : '#f59e0b'}
      stroke="#fef3c7"
      strokeWidth="1.4"
    />
    {/* Wing */}
    <ellipse cx="32" cy="43" rx="11" ry="6" fill={picked ? '#059669' : '#d97706'} stroke="#fef3c7" strokeOpacity="0.55" strokeWidth="1" />
    {/* Head */}
    <circle cx="44" cy="26" r="10.5" fill={picked ? '#6ee7b7' : '#fbbf24'} stroke="#fef3c7" strokeWidth="1.4" />
    {/* Eye */}
    <circle cx="47.5" cy="24" r="2" fill="#0f172a" />
    <circle cx="48" cy="23.4" r="0.7" fill="#ffffff" />
    {/* Orange Bill */}
    <polygon points="53,24 65,27 53,31" fill="#ea580c" stroke="#fed7aa" strokeWidth="0.8" />
    {/* Bottom Number / Score Tag */}
    <rect x="20" y="38" width="24" height="12" rx="4" fill="#0f172a" fillOpacity="0.8" />
    <text x="32" y="47" textAnchor="middle" fontSize="8.5" fontWeight="900" fontFamily="monospace" fill="#fde047">
      {revealPts ? `+${pts}` : `#${id + 1}`}
    </text>
  </svg>
);

export const HookDuckGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [ducks, setDucks] = useState<PondDuck[]>(() => createPondDucks(clampBotWinRate(botWinRatePercent)));
  const [hooksLeft, setHooksLeft] = useState(3);
  const [score, setScore] = useState(0);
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
    setDucks(createPondDucks(winRateRef.current));
    setHooksLeft(3);
    setScore(0);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'পুকুরের ৬টি হাঁসের মধ্যে ৩টি হুক করুন! মোট ৯৫+ পয়েন্ট পেলে জয়।'
        : 'Hook 3 floating ducks from the fairground water trough! Reach 95+ pts to win.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  const handleHookDuck = (duckId: number) => {
    if (phase !== 'playing' || hooksLeft <= 0) return;
    const target = ducks.find((d) => d.id === duckId);
    if (!target || target.picked) return;

    soundFx.ding();
    const nextScore = score + target.pts;
    const nextHooks = hooksLeft - 1;
    setDucks((prev) => prev.map((d) => (d.id === duckId ? { ...d, picked: true } : d)));
    setScore(nextScore);
    setHooksLeft(nextHooks);

    if (nextHooks <= 0) {
      setPhase('ended');
      const baseMult = nextScore >= 120 ? 2.4 : nextScore >= 95 ? 1.85 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = baseMult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (baseMult > 0) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `দারুণ! হুক স্কোর ${nextScore} · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Great Catch! Total ${nextScore} pts · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `মোট ${nextScore} পয়েন্ট (পুরস্কার পেতে ৯৫+ পয়েন্ট প্রয়োজন ছিল)।`
            : `Total ${nextScore} pts (needed 95+ pts to win).`
        );
      }

      setSettling(true);
      void onFinishRound({
        payout,
        score: nextScore,
        outcome: baseMult > 0 ? 'win' : 'loss'
      }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    } else {
      setStatusMsg(
        isBn
          ? `হাঁস #${duckId + 1} থেকে +${target.pts} পয়েন্ট! আরও ${nextHooks}টি হুক বাকি।`
          : `Hooked Duck #${duckId + 1} for +${target.pts} pts! ${nextHooks} hooks left.`
      );
    }
  };

  const maxMult = Number((2.4 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'হাঁস হুকিং পুকুর (Hook a Duck)' : 'Carnival Hook-a-Duck Pond'}
      subtitle={isBn ? '৬টি ভাসমান হাঁস থেকে ৩টি বেছে হুক করুন · ৯৫+ পয়েন্টে জয়' : 'Hook 3 floating brass-ring ducks · 95+ pts wins up to 2.4x'}
      theme="midway_teal"
      gameId="hook_duck"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-cyan-300/25 text-emerald-200 font-bold tabular-nums">
          {score} pts · {hooksLeft} {isBn ? 'হুক' : 'hooks'}
        </div>
      }
    >
      {/* Fairground Aqua Water Pond Basin */}
      <div className="relative rounded-3xl bg-[radial-gradient(ellipse_at_center,#0e7490_0%,#155e75_50%,#083344_100%)] border-4 border-amber-400/50 shadow-[inset_0_10px_28px_rgba(0,0,0,0.65)] p-5 overflow-hidden">
        <div className="grid grid-cols-3 gap-3.5 relative z-10">
          {ducks.map((duck) => (
            <button
              key={duck.id}
              type="button"
              disabled={duck.picked || phase !== 'playing'}
              onClick={() => handleHookDuck(duck.id)}
              className={`min-h-[96px] rounded-2xl border flex flex-col items-center justify-center p-2 transition-all cursor-pointer disabled:cursor-default ${
                duck.picked
                  ? 'bg-emerald-950/55 border-emerald-300/60 scale-95'
                  : 'bg-cyan-950/35 hover:bg-cyan-900/50 border-cyan-200/30 hover:-translate-y-1 shadow-lg'
              }`}
            >
              <PondDuckSvg
                picked={duck.picked}
                id={duck.id}
                pts={duck.pts}
                revealPts={duck.picked || phase === 'ended'}
              />
            </button>
          ))}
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
