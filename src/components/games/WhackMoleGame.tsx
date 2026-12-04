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

type HoleState = 'empty' | 'mole' | 'crown' | 'bomb';

const BurrowContentSvg: React.FC<{ state: HoleState }> = ({ state }) => (
  <svg viewBox="0 0 84 68" className="w-20 h-16">
    {/* Recessed Dark Burrow Hole */}
    <ellipse cx="42" cy="54" rx="34" ry="11" fill="#1c1917" stroke="#b45309" strokeWidth="2.5" />
    {state === 'mole' && (
      <g>
        <path d="M22 53 C22 20 62 20 62 53 Z" fill="#b45309" stroke="#fde68a" strokeWidth="1.8" />
        <ellipse cx="42" cy="40" rx="11" ry="8" fill="#fed7aa" />
        <ellipse cx="42" cy="36" rx="4" ry="2.5" fill="#f43f5e" />
        <circle cx="33" cy="30" r="2.6" fill="#0f172a" />
        <circle cx="51" cy="30" r="2.6" fill="#0f172a" />
        <circle cx="33.8" cy="29" r="0.9" fill="#ffffff" />
        <circle cx="51.8" cy="29" r="0.9" fill="#ffffff" />
      </g>
    )}
    {state === 'crown' && (
      <g>
        <path d="M21 53 C21 19 63 19 63 53 Z" fill="#eab308" stroke="#fef08a" strokeWidth="2" />
        <polygon points="28,22 33,8 42,18 51,8 56,22" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
        <ellipse cx="42" cy="41" rx="11" ry="8" fill="#fef3c7" />
        <ellipse cx="42" cy="37" rx="4" ry="2.5" fill="#dc2626" />
        <circle cx="33" cy="31" r="2.6" fill="#0f172a" />
        <circle cx="51" cy="31" r="2.6" fill="#0f172a" />
      </g>
    )}
    {state === 'bomb' && (
      <g>
        <path d="M42 22 Q47 13 55 15" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="56" cy="15" r="3.5" fill="#f97316" />
        <circle cx="56" cy="15" r="1.6" fill="#fef08a" />
        <circle cx="42" cy="40" r="16" fill="#1e293b" stroke="#fb7185" strokeWidth="2" />
        <text x="42" y="45" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fb7185">
          ✕
        </text>
      </g>
    )}
  </svg>
);

export const WhackMoleGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [holes, setHoles] = useState<HoleState[]>(Array(9).fill('empty'));
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const finishedRef = useRef(false);
  const scoreRef = useRef(0);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const finishRound = useCallback(
    (finalScore: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase('ended');
      setHoles(Array(9).fill('empty'));

      const baseMult = finalScore >= 140 ? 2.3 : finalScore >= 95 ? 1.75 : 0;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = baseMult > 0 && stake > 0 ? Number((stake * mult).toFixed(2)) : 0;

      if (baseMult > 0) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `দ্রুত হাত! স্কোর ${finalScore} · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Lightning Reflex! Score ${finalScore} · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `মোট ${finalScore} পয়েন্ট (পুরস্কার পেতে ৯৫+ পয়েন্ট প্রয়োজন)।`
            : `Scored ${finalScore} pts (need 95+ pts to win).`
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
    soundFx.click();
    finishedRef.current = false;
    scoreRef.current = 0;
    setHoles(Array(9).fill('empty'));
    setScore(0);
    setTimeLeft(18);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'উঁকি দেওয়া মোল (+১০) ও ক্রাউন মোল (+২৫) হিট করুন! বোমা (-২০) এড়িয়ে ৯৫+ করুন।'
        : 'Whack moles (+10) & golden king moles (+25)! Avoid bombs (-20) and hit 95+ pts.'
    );
  }, [isBn]);

  useEffect(() => {
    resetRound();
  }, [resetRound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const intervalMs = Math.max(460, 740 - winRateRef.current * 2);
    const spawner = window.setInterval(() => {
      const next: HoleState[] = Array(9).fill('empty');
      const idx1 = Math.floor(Math.random() * 9);
      let idx2 = Math.floor(Math.random() * 9);
      if (idx2 === idx1) idx2 = (idx1 + 4) % 9;

      const r1 = Math.random();
      next[idx1] = r1 < 0.22 ? 'crown' : r1 < 0.42 ? 'bomb' : 'mole';
      if (Math.random() < 0.65) {
        next[idx2] = Math.random() < 0.3 ? 'bomb' : 'mole';
      }
      setHoles(next);
    }, intervalMs);
    return () => window.clearInterval(spawner);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishRound(scoreRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finishRound, phase]);

  const handleWhack = (idx: number) => {
    if (phase !== 'playing') return;
    const cur = holes[idx];
    if (cur === 'empty') return;

    const pts = cur === 'crown' ? 25 : cur === 'mole' ? 10 : -20;
    if (pts > 0) soundFx.ding();
    else soundFx.lose();

    const nextScore = Math.max(0, scoreRef.current + pts);
    scoreRef.current = nextScore;
    setScore(nextScore);
    setHoles((prev) => prev.map((h, i) => (i === idx ? 'empty' : h)));
  };

  const maxMult = Number((2.3 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'হোয়াক-এ-মোল স্টল (Whack-a-Mole)' : 'Carnival Whack-a-Mole'}
      subtitle={isBn ? '১৮ সেকেন্ডের মধ্যে দ্রুত ট্যাপ · ৯৫+ পয়েন্টে জয় (২.৩x পর্যন্ত)' : '18s fast pop-up arcade · Score 95+ pts to win up to 2.3x'}
      theme="amber_wood"
      gameId="whack_mole"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {score} pts · {timeLeft}s
        </div>
      }
    >
      {/* Carved Wooden Fairground Mole Bench */}
      <div className="grid grid-cols-3 gap-3 max-w-md mx-auto rounded-2xl bg-gradient-to-b from-[#6e3a16] to-[#3d1d09] border-4 border-amber-400/40 shadow-[inset_0_8px_24px_rgba(0,0,0,0.65)] p-4">
        {holes.map((state, idx) => (
          <button
            key={idx}
            type="button"
            disabled={phase !== 'playing'}
            onClick={() => handleWhack(idx)}
            className={`relative h-24 rounded-2xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer overflow-hidden ${
              state === 'crown'
                ? 'bg-amber-950/60 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                : state === 'mole'
                  ? 'bg-emerald-950/45 border-emerald-400/60'
                  : state === 'bomb'
                    ? 'bg-rose-950/60 border-rose-400/75'
                    : 'bg-black/35 border-amber-900/60'
            }`}
          >
            <BurrowContentSvg state={state} />
            {state !== 'empty' && (
              <span
                className={`absolute top-1 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${
                  state === 'bomb' ? 'bg-rose-600 text-white' : 'bg-amber-300 text-slate-950'
                }`}
              >
                {state === 'crown' ? '+25' : state === 'mole' ? '+10' : '-20'}
              </span>
            )}
          </button>
        ))}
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
