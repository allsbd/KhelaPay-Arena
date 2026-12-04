import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { StallBoothShell, StallStatusStrip } from './StallBoothShell';
import { Coins, RotateCcw } from 'lucide-react';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  }) => Promise<void>;
}

const BrassCupSvg: React.FC<{ label: number }> = ({ label }) => (
  <svg viewBox="0 0 96 84" className="w-20 h-18 sm:w-24 sm:h-20 drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]">
    <defs>
      <linearGradient id={`cupBody-${label}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#92400e" />
        <stop offset="30%" stopColor="#fbbf24" />
        <stop offset="55%" stopColor="#fef08a" />
        <stop offset="85%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </linearGradient>
    </defs>
    {/* Cup Top Handle Knob */}
    <ellipse cx="48" cy="10" rx="14" ry="4" fill="#b45309" stroke="#fef3c7" strokeWidth="1" />
    {/* Flared Inverted Goblet Body */}
    <path
      d="M28 12 C28 9 68 9 68 12 L84 68 C85 73 11 73 12 68 Z"
      fill={`url(#cupBody-${label})`}
      stroke="#78350f"
      strokeWidth="1.5"
    />
    {/* Decorative Rings */}
    <path d="M22 36 Q48 41 74 36" fill="none" stroke="#78350f" strokeOpacity="0.65" strokeWidth="2" />
    <path d="M16 56 Q48 62 80 56" fill="none" stroke="#fef08a" strokeOpacity="0.7" strokeWidth="1.5" />
    {/* Rolled Rim */}
    <ellipse cx="48" cy="70" rx="38" ry="8" fill="#451a03" stroke="#fcd34d" strokeWidth="2" />
    <text x="48" y="49" textAnchor="middle" fontSize="13" fontWeight="900" fontFamily="monospace" fill="#451a03">
      #{label}
    </text>
  </svg>
);

export const CupShellGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [round, setRound] = useState(1);
  const [pearlSlot, setPearlSlot] = useState(1);
  const [cupOrder, setCupOrder] = useState<[number, number, number]>([0, 1, 2]);
  const [revealed, setRevealed] = useState(true);
  const [shuffling, setShuffling] = useState(false);
  const [phase, setPhase] = useState<'ready' | 'picking' | 'ended'>('ready');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const shuffleRef = useRef<number | null>(null);
  const winRateRef = useRef(clampBotWinRate(botWinRatePercent));
  winRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (shuffleRef.current) window.clearInterval(shuffleRef.current);
    };
  }, []);

  const resetGame = useCallback(() => {
    if (shuffleRef.current) window.clearInterval(shuffleRef.current);
    soundFx.click();
    setRound(1);
    setPearlSlot(1);
    setCupOrder([0, 1, 2]);
    setRevealed(true);
    setShuffling(false);
    setPhase('ready');
    setStatusMsg(
      isBn
        ? 'মাঝের বাটির নিচে সোনালী মুক্তা দেখুন—শাফল শুরু করতে চাপুন!'
        : 'Watch the golden pearl under the center cup — tap Shuffle to begin!'
    );
  }, [isBn]);

  useEffect(() => {
    resetGame();
  }, [resetGame]);

  const startShuffle = (curRound: number) => {
    if (shuffleRef.current) window.clearInterval(shuffleRef.current);
    setRevealed(false);
    setShuffling(true);
    setPhase('picking');
    soundFx.click();

    const swapsCount = 4 + curRound * 2;
    const speedMs = Math.max(210, (curRound === 1 ? 350 : curRound === 2 ? 275 : 225) - (winRateRef.current - 50));
    let step = 0;
    let curOrder: [number, number, number] = [...cupOrder] as [number, number, number];
    let curPearl = pearlSlot;

    shuffleRef.current = window.setInterval(() => {
      if (!mountedRef.current) {
        if (shuffleRef.current) window.clearInterval(shuffleRef.current);
        return;
      }
      const a = Math.floor(Math.random() * 3);
      let b = Math.floor(Math.random() * 3);
      if (a === b) b = (a + 1) % 3;
      const nextOrder: [number, number, number] = [...curOrder] as [number, number, number];
      [nextOrder[a], nextOrder[b]] = [nextOrder[b], nextOrder[a]];
      curOrder = nextOrder;
      if (curPearl === a) curPearl = b;
      else if (curPearl === b) curPearl = a;
      setCupOrder(curOrder);
      setPearlSlot(curPearl);
      soundFx.card();
      step++;
      if (step >= swapsCount) {
        if (shuffleRef.current) window.clearInterval(shuffleRef.current);
        setShuffling(false);
        setStatusMsg(
          isBn
            ? `রাউন্ড ${curRound}/৩: মুক্তাটি কোন বাটির নিচে?`
            : `Round ${curRound}/3: Which brass cup hides the golden pearl?`
        );
      }
    }, speedMs);
  };

  const handlePickCup = (slotIdx: number) => {
    if (phase !== 'picking' || shuffling) return;
    setRevealed(true);
    if (slotIdx === pearlSlot) {
      soundFx.ding();
      if (round >= 3) {
        setPhase('ended');
        const mult = Number((2.8 * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        soundFx.win();
        setStatusMsg(
          isBn
            ? `৩/৩ রাউন্ড জয়! ৳${payout.toFixed(0)} (${mult}x) জিতেছেন!`
            : `3/3 Perfect Read! Won ৳${payout.toFixed(0)} (${mult}x)!`
        );
        setSettling(true);
        void onFinishRound({ payout, score: 300, outcome: 'win' }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        setPhase('ready');
        setStatusMsg(
          isBn
            ? `সঠিক! পরের রাউন্ড (${nextRound}/৩)-এর জন্য শাফল চাপুন অথবা এখনই ১.৫x ক্যাশআউট নিন।`
            : `Correct! Tap Next Shuffle for Round ${nextRound}/3 or Cash Out early.`
        );
      }
    } else {
      soundFx.lose();
      setPhase('ended');
      setStatusMsg(
        isBn
          ? 'ভুল বাটি! সোনালী মুক্তা অন্য বাটির নিচে ছিল।'
          : 'Wrong cup! The golden pearl was under another brass cup.'
      );
      setSettling(true);
      void onFinishRound({ payout: 0, score: (round - 1) * 60, outcome: 'loss' }).finally(() => {
        if (mountedRef.current) setSettling(false);
      });
    }
  };

  const handleEarlyCashout = () => {
    if (phase !== 'ready' || round <= 1) return;
    soundFx.win();
    setPhase('ended');
    const base = round === 2 ? 1.45 : 2.05;
    const mult = Number((base * payoutScale).toFixed(2));
    const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
    setStatusMsg(
      isBn
        ? `স্মার্ট ক্যাশআউট (${mult}x)! ৳${payout.toFixed(0)} যোগ হয়েছে।`
        : `Smart Cashout (${mult}x)! ৳${payout.toFixed(0)} secured.`
    );
    setSettling(true);
    void onFinishRound({ payout, score: (round - 1) * 100, outcome: 'cashed_out' }).finally(() => {
      if (mountedRef.current) setSettling(false);
    });
  };

  const maxMult = Number((2.8 * payoutScale).toFixed(2));

  return (
    <StallBoothShell
      title={isBn ? 'তিন বাটি খেলা (Cup Shell)' : 'Three-Cup Shell Stall'}
      subtitle={isBn ? 'সোনালী মুক্তার গতি অনুসরণ করুন · রাউন্ড ৩/৩ জয়ে ২.৮x' : 'Track the golden pearl across 3 rounds · Win up to 2.8x'}
      theme="velvet_crimson"
      gameId="cup_shell"
      stake={stake}
      maxMult={maxMult}
      userBalance={userBalance}
      lang={lang}
      rightStats={
        <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-amber-300/25 text-amber-200 font-bold tabular-nums">
          {isBn ? 'রাউন্ড:' : 'Round:'} {round}/3
        </div>
      }
    >
      {/* Velvet Magician Felt Table */}
      <div className="relative h-52 rounded-2xl bg-[radial-gradient(ellipse_at_center,#7f1d1d_0%,#450a0a_75%,#1f0406_100%)] border-2 border-amber-300/35 shadow-[inset_0_10px_32px_rgba(0,0,0,0.75)] overflow-hidden">
        <div className="pointer-events-none absolute inset-3 rounded-xl border border-dashed border-amber-200/25" />

        {/* Revealed Golden Pearl underneath pearlSlot */}
        {revealed && (
          <div
            style={{ left: `${pearlSlot * 33.333 + 16.666}%` }}
            className="absolute bottom-7 -translate-x-1/2 z-10"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-yellow-100 via-amber-400 to-amber-700 border border-yellow-100 shadow-[0_0_20px_rgba(253,224,71,0.95)]" />
          </div>
        )}

        {/* Sliding Brass Cups keyed by cupId for authentic lateral swap motion */}
        {[0, 1, 2].map((cupId) => {
          const slotIdx = cupOrder.indexOf(cupId);
          return (
            <button
              key={cupId}
              type="button"
              disabled={phase !== 'picking' || shuffling}
              onClick={() => handlePickCup(slotIdx)}
              style={{ left: `${slotIdx * 33.333 + 16.666}%` }}
              className={`absolute bottom-7 -translate-x-1/2 flex flex-col items-center justify-end z-20 transition-all duration-200 cursor-pointer disabled:cursor-default ${
                revealed ? '-translate-y-8' : 'translate-y-0 hover:-translate-y-2'
              }`}
            >
              <BrassCupSvg label={cupId + 1} />
            </button>
          );
        })}

        {/* Table Felt Edge */}
        <div className="absolute bottom-0 inset-x-0 h-5 bg-gradient-to-b from-[#6d3512] to-[#341604] border-t border-amber-300/35" />
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {phase === 'ready' && (
          <>
            <button
              type="button"
              onClick={() => startShuffle(round)}
              className="min-h-[44px] px-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-800 hover:brightness-105 active:translate-y-0.5 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
            >
              {round === 1
                ? isBn ? 'শাফল শুরু করুন' : 'Start Shuffle'
                : isBn ? `রাউন্ড ${round} শাফল` : `Shuffle Round ${round}`}
            </button>
            {round > 1 && (
              <button
                type="button"
                onClick={handleEarlyCashout}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Coins className="w-4 h-4" />
                {isBn ? `ক্যাশআউট (${round === 2 ? '1.45x' : '2.05x'})` : `Cash Out (${round === 2 ? '1.45x' : '2.05x'})`}
              </button>
            )}
          </>
        )}
        {phase === 'ended' && stake === 0 && (
          <button
            type="button"
            disabled={settling}
            onClick={resetGame}
            className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {isBn ? 'আবার খেলুন' : 'Play Again'}
          </button>
        )}
      </div>

      <StallStatusStrip message={statusMsg} active={phase !== 'ended'} />
    </StallBoothShell>
  );
};
