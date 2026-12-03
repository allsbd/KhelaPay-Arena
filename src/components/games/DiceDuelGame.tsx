import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, decideUserFavor, rollBiasedBoardDie } from '../../utils/botWinRate';
import { Bot, Dices, Flag, RotateCcw, Trophy, Users } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface DiceDuelGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss';
  }) => Promise<void>;
}

type DiceZone = 'low' | 'seven' | 'high' | 'even' | 'odd';

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72]
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72]
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72]
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72]
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75]
  ]
};

const SEAT_BADGES = [
  'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
  'border-amber-500/40 bg-amber-500/10 text-amber-400',
  'border-rose-500/40 bg-rose-500/10 text-rose-400',
  'border-sky-500/40 bg-sky-500/10 text-sky-400'
];

const DiceFace: React.FC<{ value: number; rolling: boolean }> = ({ value, rolling }) => (
  <div
    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-[#ffffff] via-[#f6f0e1] to-[#d8ccb2] border-2 border-amber-200/90 shadow-[inset_0_-6px_10px_rgba(120,100,70,0.4),inset_0_3px_5px_rgba(255,255,255,0.95),0_14px_24px_rgba(2,6,23,0.6)] p-1.5 flex items-center justify-center transition-all duration-150 ${
      rolling ? 'scale-90 rotate-12 opacity-85' : 'scale-100 rotate-0'
    }`}
  >
    <div className="w-full h-full rounded-xl border border-stone-300/60 bg-gradient-to-br from-[#fffdf8] to-[#efe6d2] flex items-center justify-center shadow-inner">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {(PIP_POSITIONS[value] || PIP_POSITIONS[1]).map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy - 1} r={value === 1 ? '13.5' : '10'} fill="rgba(255,255,255,0.65)" />
            <circle
              cx={cx}
              cy={cy}
              r={value === 1 ? '12.5' : '9.4'}
              fill={value === 1 || value === 6 ? '#be123c' : '#0f172a'}
            />
          </g>
        ))}
      </svg>
    </div>
  </div>
);

export const DiceDuelGame: React.FC<DiceDuelGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 1,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMp = Boolean(multiplayer);
  const mpRoom = multiplayer?.room;
  const isBattleMode = isMp || botPlayerCount >= 2;
  const seatCount = isMp ? mpRoom!.seats.length : Math.max(1, Math.min(4, botPlayerCount));

  // ---------------- SOLO PREDICTION STATE ----------------
  const [zone, setZone] = useState<DiceZone>('high');
  const [dice, setDice] = useState<[number, number]>([4, 5]);
  const [rolling, setRolling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{
    sum: number;
    won: boolean;
    payout: number;
  } | null>(null);

  // ---------------- 2-4P BATTLE STATE ----------------
  const [battleRound, setBattleRound] = useState<number>(1);
  const [battleMaxRounds, setBattleMaxRounds] = useState<number>(3);
  const [battleTotals, setBattleTotals] = useState<number[]>(() => Array(seatCount).fill(0));
  const [battleRolls, setBattleRolls] = useState<number[][]>(() => Array.from({ length: seatCount }, () => []));
  const [battleTurnSeat, setBattleTurnSeat] = useState<number>(0);
  const [battleStatus, setBattleStatus] = useState<string>('');
  const [battleWinner, setBattleWinner] = useState<number | null>(null);

  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (isMp) return;
    setDice([4, 5]);
    setRolling(false);
    setBusy(false);
    setLastResult(null);
    setBattleRound(1);
    setBattleMaxRounds(3);
    setBattleTotals(Array(seatCount).fill(0));
    setBattleRolls(Array.from({ length: seatCount }, () => []));
    setBattleTurnSeat(0);
    setBattleWinner(null);
    setBattleStatus(
      isBn ? '৩ রাউন্ডের লড়াই! প্রথম রাউন্ড শুরু করতে ডাইস রোল করুন।' : '3-Round Dice Battle! Roll twin dice to start Round 1.'
    );
  }, [botPlayerCount, isBn, isMp, seatCount]);

  const mpState = (mpRoom?.gameState || {}) as {
    round?: number;
    maxRounds?: number;
    totals?: number[];
    rollsPerSeat?: number[][];
    lastDice?: [number, number];
    lastEvent?: string;
    forfeitedUids?: string[];
  };

  const mpForfeitedUids = useMemo(
    () => new Set<string>(Array.isArray(mpState.forfeitedUids) ? mpState.forfeitedUids : []),
    [mpState.forfeitedUids]
  );

  const mpForfeitedSeats = useMemo(() => {
    const set = new Set<number>();
    if (isMp && mpRoom) {
      mpRoom.seats.forEach((s) => {
        if (mpForfeitedUids.has(s.uid)) set.add(s.seatIndex);
      });
    }
    return set;
  }, [isMp, mpRoom, mpForfeitedUids]);

  const activeTotals = isMp
    ? (Array.isArray(mpState.totals) && mpState.totals.length === seatCount ? mpState.totals : Array(seatCount).fill(0))
    : battleTotals;
  const activeRolls = isMp
    ? (Array.isArray(mpState.rollsPerSeat) && mpState.rollsPerSeat.length === seatCount
        ? mpState.rollsPerSeat
        : Array.from({ length: seatCount }, () => []))
    : battleRolls;
  const activeRound = isMp ? (mpState.round ?? 1) : battleRound;
  const activeMaxRounds = isMp ? (mpState.maxRounds ?? 3) : battleMaxRounds;
  const activeTurnSeat = isMp ? mpRoom!.turnSeat : battleTurnSeat;
  const activeDice: [number, number] = isMp
    ? (rolling ? dice : (Array.isArray(mpState.lastDice) && mpState.lastDice.length === 2 ? mpState.lastDice : [1, 1]))
    : dice;
  const mySeat = isMp ? multiplayer!.mySeatIndex : 0;

  const botBattleMult = Number(((seatCount === 2 ? 2.0 : seatCount === 3 ? 2.75 : 3.5) * payoutScale).toFixed(2));

  const getSeatLabel = useCallback(
    (sIdx: number) => {
      if (isMp && mpRoom) {
        const s = mpRoom.seats[sIdx];
        if (!s) return `P${sIdx + 1}`;
        if (s.uid === multiplayer?.currentUid) return isBn ? 'আপনি' : 'You';
        return s.isBot ? `Bot ${sIdx + 1}` : `@${s.username}`;
      }
      if (sIdx === 0) return isBn ? 'আপনি' : 'You';
      return isBn ? `বট ${sIdx}` : `Bot ${sIdx}`;
    },
    [isBn, isMp, mpRoom, multiplayer?.currentUid]
  );

  // ---------------- SOLO HANDLER ----------------
  const scale = (base: number) => Number((base * payoutScale).toFixed(2));
  const zones: {
    id: DiceZone;
    label: string;
    labelBn: string;
    sub: string;
    mult: number;
    check: (sum: number) => boolean;
  }[] = [
    { id: 'low', label: 'Low (2 – 6)', labelBn: 'নিম্ন (২ – ৬)', sub: '41.6%', mult: scale(1.95), check: (s) => s >= 2 && s <= 6 },
    { id: 'seven', label: 'Lucky 7', labelBn: 'লাকি ৭', sub: '16.7%', mult: scale(3.5), check: (s) => s === 7 },
    { id: 'high', label: 'High (8 – 12)', labelBn: 'উচ্চ (৮ – ১২)', sub: '41.6%', mult: scale(1.95), check: (s) => s >= 8 && s <= 12 },
    { id: 'even', label: 'Even Sum', labelBn: 'জোড় সংখ্যা', sub: '50%', mult: scale(1.85), check: (s) => s % 2 === 0 },
    { id: 'odd', label: 'Odd Sum', labelBn: 'বিজোড় সংখ্যা', sub: '50%', mult: scale(1.85), check: (s) => s % 2 === 1 }
  ];
  const activeZone = zones.find((z) => z.id === zone) || zones[0];

  const handleSoloRoll = () => {
    if (rolling || busy) return;
    soundFx.click();
    setRolling(true);
    setLastResult(null);

    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks++;
      setDice([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
      if (ticks >= 6) {
        window.clearInterval(interval);
        const effWinRate = clampBotWinRate(botWinRatePercent);
        let d1 = Math.floor(Math.random() * 6) + 1;
        let d2 = Math.floor(Math.random() * 6) + 1;
        if (Math.abs(effWinRate - 50) >= 3) {
          const wantWin = decideUserFavor(effWinRate);
          const allPairs: [number, number][] = [];
          for (let a = 1; a <= 6; a++) {
            for (let b = 1; b <= 6; b++) {
              if (activeZone.check(a + b) === wantWin) allPairs.push([a, b]);
            }
          }
          if (allPairs.length > 0) {
            const pick = allPairs[Math.floor(Math.random() * allPairs.length)];
            d1 = pick[0];
            d2 = pick[1];
          }
        }
        const sum = d1 + d2;
        setDice([d1, d2]);
        setRolling(false);

        const won = activeZone.check(sum);
        const payout = won ? Number((stake * activeZone.mult).toFixed(2)) : 0;
        const score = won ? Math.round(sum * 40 + activeZone.mult * 100) : sum * 10;

        setLastResult({ sum, won, payout });
        if (won) soundFx.win();
        else soundFx.lose();

        setBusy(true);
        onFinishRound({ payout, score, outcome: won ? 'win' : 'loss' }).finally(() => {
          if (mountedRef.current) setBusy(false);
        });
      }
    }, 65);
  };

  // ---------------- 2-4P BATTLE HANDLER ----------------
  const executeBattleRoll = useCallback(
    (moverSeat: number) => {
      if (rolling || busy || battleWinner !== null) return;
      soundFx.click();
      setRolling(true);

      let ticks = 0;
      const interval = window.setInterval(async () => {
        if (!mountedRef.current) {
          window.clearInterval(interval);
          return;
        }
        ticks++;
        setDice([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
        if (ticks < 6) return;

        window.clearInterval(interval);
        const d1 = isMp
          ? Math.floor(Math.random() * 6) + 1
          : rollBiasedBoardDie(botWinRatePercent, moverSeat === 0 ? 'user' : 'bot', [5, 6]);
        const d2 = isMp
          ? Math.floor(Math.random() * 6) + 1
          : rollBiasedBoardDie(botWinRatePercent, moverSeat === 0 ? 'user' : 'bot', [5, 6]);
        const sum = d1 + d2;
        setDice([d1, d2]);
        setRolling(false);

        const nextTotals = [...activeTotals];
        nextTotals[moverSeat] = (nextTotals[moverSeat] ?? 0) + sum;

        const nextRolls = activeRolls.map((arr, idx) => (idx === moverSeat ? [...arr, sum] : [...arr]));
        const note = isBn
          ? `${getSeatLabel(moverSeat)} রোল করেছে ${d1}+${d2} = ${sum} (মোট: ${nextTotals[moverSeat]})`
          : `${getSeatLabel(moverSeat)} rolled ${d1}+${d2} = ${sum} (Total: ${nextTotals[moverSeat]})`;

        // Check if everyone active has rolled at least `activeRound` times
        const activeIndices = Array.from({ length: seatCount }, (_, idx) => idx).filter(
          (idx) => !isMp || !mpForfeitedSeats.has(idx)
        );
        const allFinishedRound = activeIndices.every((idx) => (nextRolls[idx]?.length ?? 0) >= activeRound);

        let nextRound = activeRound;
        let nextMaxRounds = activeMaxRounds;
        let nextSeat = activeTurnSeat;

        if (allFinishedRound) {
          if (activeRound >= activeMaxRounds) {
            // Check winner or tiebreaker
            let maxTotal = -1;
            activeIndices.forEach((idx) => {
              if (nextTotals[idx] > maxTotal) maxTotal = nextTotals[idx];
            });
            const leaders = activeIndices.filter((idx) => nextTotals[idx] === maxTotal);
            if (leaders.length === 1) {
              const winnerSeat = leaders[0];
              if (isMp && multiplayer && mpRoom) {
                setBusy(true);
                const playerScores: Record<string, number> = {};
                mpRoom.seats.forEach((s, idx) => {
                  if (!s.isBot) playerScores[s.uid] = (nextTotals[idx] ?? 0) * 15 + (idx === winnerSeat ? 300 : 0);
                });
                try {
                  await multiplayer.onCompleteRoom({
                    winnerSeatIndex: winnerSeat,
                    finalGameState: {
                      round: activeRound,
                      maxRounds: activeMaxRounds,
                      totals: nextTotals,
                      rollsPerSeat: nextRolls,
                      lastDice: [d1, d2],
                      lastEvent: note,
                      forfeitedUids: Array.from(mpForfeitedUids)
                    },
                    playerScores,
                    note: `dice_duel: ${getSeatLabel(winnerSeat)} won (${nextTotals[winnerSeat]} pts)`
                  });
                } finally {
                  if (mountedRef.current) setBusy(false);
                }
                return;
              }

              // Multi-Bot finish
              setBattleTotals(nextTotals);
              setBattleRolls(nextRolls);
              setBattleWinner(winnerSeat);
              setBattleStatus(note);
              const won = winnerSeat === 0;
              const payout = won ? Number((stake * botBattleMult).toFixed(2)) : 0;
              const score = nextTotals[0] * 15 + (won ? 300 : 0);
              setLastResult({ sum: nextTotals[0], won, payout });
              if (won) soundFx.win();
              else soundFx.lose();

              setBusy(true);
              try {
                await onFinishRound({ payout, score, outcome: won ? 'win' : 'loss' });
              } finally {
                if (mountedRef.current) setBusy(false);
              }
              return;
            }

            // Tied for 1st! Trigger Sudden-Death Extra Round!
            nextMaxRounds = activeMaxRounds + 1;
            nextRound = activeRound + 1;
            nextSeat = activeIndices[0] ?? 0;
          } else {
            nextRound = activeRound + 1;
            nextSeat = activeIndices[0] ?? 0;
          }
        } else {
          // Pick next active seat that hasn't rolled this round yet
          const nextPending =
            activeIndices.find((idx) => idx > moverSeat && (nextRolls[idx]?.length ?? 0) < activeRound) ??
            activeIndices.find((idx) => (nextRolls[idx]?.length ?? 0) < activeRound) ??
            activeIndices[0] ??
            0;
          nextSeat = nextPending;
        }

        if (isMp && multiplayer) {
          setBusy(true);
          try {
            await multiplayer.onSyncMove(
              {
                round: nextRound,
                maxRounds: nextMaxRounds,
                totals: nextTotals,
                rollsPerSeat: nextRolls,
                lastDice: [d1, d2],
                lastEvent: note,
                forfeitedUids: Array.from(mpForfeitedUids)
              },
              nextSeat
            );
          } finally {
            if (mountedRef.current) setBusy(false);
          }
        } else {
          setBattleRound(nextRound);
          setBattleMaxRounds(nextMaxRounds);
          setBattleTotals(nextTotals);
          setBattleRolls(nextRolls);
          setBattleTurnSeat(nextSeat);
          setBattleStatus(note);
        }
      }, 65);
    },
    [
      activeMaxRounds,
      activeRolls,
      activeRound,
      activeTotals,
      activeTurnSeat,
      battleWinner,
      botBattleMult,
      botWinRatePercent,
      busy,
      getSeatLabel,
      isBn,
      isMp,
      mpForfeitedSeats,
      mpForfeitedUids,
      mpRoom,
      multiplayer,
      onFinishRound,
      rolling,
      seatCount,
      stake
    ]
  );

  // Bot auto roll for 2-4P Battle mode
  useEffect(() => {
    if (!isBattleMode || rolling || busy || battleWinner !== null) return;
    if (isMp) {
      if (!mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
      const seatObj = mpRoom.seats[activeTurnSeat];
      if (!seatObj || !seatObj.isBot) return;
    } else {
      if (activeTurnSeat === 0) return;
    }

    const id = window.setTimeout(() => {
      if (mountedRef.current) executeBattleRoll(activeTurnSeat);
    }, 650);
    timersRef.current.push(id);
    return () => window.clearTimeout(id);
  }, [activeTurnSeat, battleWinner, busy, executeBattleRoll, isBattleMode, isMp, mpRoom, multiplayer?.isHost, rolling]);

  const resetBattle = () => {
    if (isMp) return;
    setBattleRound(1);
    setBattleMaxRounds(3);
    setBattleTotals(Array(seatCount).fill(0));
    setBattleRolls(Array.from({ length: seatCount }, () => []));
    setBattleTurnSeat(0);
    setBattleWinner(null);
    setLastResult(null);
    setBattleStatus(isBn ? 'নতুন ৩ রাউন্ড যুদ্ধ শুরু! ডাইস রোল করুন।' : 'New 3-Round Battle! Roll twin dice.');
  };

  // ---------------- RENDER 2-4P BATTLE MODE ----------------
  if (isBattleMode) {
    const isMyRoll = isMp
      ? mpRoom?.status === 'playing' && activeTurnSeat === mySeat && !rolling && !busy
      : battleWinner === null && activeTurnSeat === 0 && !rolling && !busy;

    const statusLine = isMp ? (mpState.lastEvent || battleStatus) : battleStatus;

    return (
      <div className="rounded-[22px] p-2 bg-gradient-to-b from-[#5c3618] via-[#3e220c] to-[#2a1506] border-2 border-[#7c4d25] shadow-xl">
        <div className="rounded-[16px] bg-[radial-gradient(ellipse_at_center,#0b6e4f_0%,#064e3b_72%,#022c22_100%)] border border-amber-300/25 text-white overflow-hidden">
        <div className="px-5 py-3.5 bg-black/30 border-b border-white/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm">
            {isMp ? <Users className="w-4 h-4 text-amber-300" /> : <Bot className="w-4 h-4 text-amber-300" />}
            <span className="font-display font-semibold">
              {isMp
                ? isBn ? `ডাইস ব্যাটেল (${mpRoom?.roomCode})` : `Dice Battle (${mpRoom?.roomCode})`
                : isBn ? `ডাইস ডুয়েল (${seatCount} প্লেয়ার)` : `Dice Duel (${seatCount}P Battle)`}
            </span>
            <span className="text-white/40">·</span>
            <span className="font-mono text-amber-300 tabular-nums">
              {isBn ? `রাউন্ড ${activeRound}/${activeMaxRounds}` : `Round ${activeRound}/${activeMaxRounds}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-emerald-100/80 tabular-nums">
            <GameBalanceBadge balance={userBalance} lang={lang} />
            <span>
              {isMp
                ? isBn ? `পট: ৳${mpRoom?.totalPot.toFixed(2)}` : `Pot: ৳${mpRoom?.totalPot.toFixed(2)}`
                : isBn ? `স্টেক: ৳${stake} · ${botBattleMult}x` : `Stake: ৳${stake} · ${botBattleMult}x`}
            </span>
            {isMp && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void multiplayer!.onForfeitRoom().finally(() => {
                    if (mountedRef.current) setBusy(false);
                  });
                }}
                className="px-2.5 py-1 rounded bg-rose-600/80 hover:bg-rose-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3 h-3" />
                {isBn ? 'হার মানুন' : 'Forfeit'}
              </button>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Stitched Felt & Leather Dice Pit */}
          <div className="relative flex flex-col sm:flex-row items-center justify-between gap-6 p-6 rounded-2xl bg-[radial-gradient(ellipse_at_center,#0b5d44_0%,#043627_100%)] border-2 border-amber-300/35 shadow-[inset_0_8px_28px_rgba(0,0,0,0.6)]">
            <div className="pointer-events-none absolute inset-2 rounded-xl border border-dashed border-amber-200/25" />
            <div className="flex items-center gap-5 relative z-10">
              <DiceFace value={activeDice[0]} rolling={rolling} />
              <DiceFace value={activeDice[1]} rolling={rolling} />
            </div>
            <div className="text-center sm:text-right space-y-1 relative z-10">
              <div className="text-xs text-amber-200/80 uppercase tracking-wider font-semibold">
                {isBn ? 'দুই ছক্কার যোগফল' : 'Current Roll Sum'}
              </div>
              <div className="text-4xl font-mono font-bold tabular-nums text-white drop-shadow">
                {activeDice[0] + activeDice[1]}
              </div>
              <div className="text-xs text-emerald-300 font-medium">{statusLine}</div>
            </div>
          </div>

          {/* 2-4 Player Scoreboard */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: seatCount }).map((_, idx) => {
              const isTurn = battleWinner === null && activeTurnSeat === idx;
              const isWin = battleWinner === idx;
              const rolls = activeRolls[idx] || [];
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 space-y-1.5 ${SEAT_BADGES[idx % SEAT_BADGES.length]} ${
                    isTurn ? 'ring-2 ring-white/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold truncate">
                    <span className="truncate flex items-center gap-1">
                      {isWin && <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      {getSeatLabel(idx)}
                    </span>
                  </div>
                  <div className="text-2xl font-mono font-black text-white tabular-nums">
                    {activeTotals[idx] ?? 0}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {rolls.length > 0 ? rolls.join(' + ') : '—'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            {lastResult && !isMp ? (
              <div className={`text-sm font-mono font-bold ${lastResult.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                {lastResult.won
                  ? isBn ? `বিজয়ী! +৳${lastResult.payout.toFixed(2)}` : `Winner! +৳${lastResult.payout.toFixed(2)}`
                  : isBn ? `${getSeatLabel(battleWinner ?? 1)} জিতেছে (-৳${stake})` : `${getSeatLabel(battleWinner ?? 1)} won (-৳${stake})`}
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                {isBn ? '৩ রাউন্ড শেষে সর্বোচ্চ স্কোর পট জিতবে।' : 'Highest cumulative score after 3 rounds wins the pot.'}
              </div>
            )}

            {battleWinner !== null && !isMp ? (
              <button
                type="button"
                disabled={busy}
                onClick={resetBattle}
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isBn ? 'আবার খেলুন' : 'Play Again'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!isMyRoll}
                onClick={() => executeBattleRoll(mySeat)}
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Dices className="w-4 h-4" />
                {rolling
                  ? isBn ? 'রোল হচ্ছে...' : 'Rolling...'
                  : isMyRoll
                    ? isBn ? 'ডাইস রোল করুন' : 'Roll Twin Dice'
                    : isBn ? `${getSeatLabel(activeTurnSeat)} রোল করছে...` : `${getSeatLabel(activeTurnSeat)} rolling...`}
              </button>
            )}
          </div>
        </div>
        </div>
      </div>
    );
  }

  // ---------------- RENDER CLASSIC SOLO ZONE MODE ----------------
  return (
    <div className="rounded-[22px] p-2 bg-gradient-to-b from-[#5c3618] via-[#3e220c] to-[#2a1506] border-2 border-[#7c4d25] shadow-xl">
      <div className="rounded-[16px] bg-[radial-gradient(ellipse_at_center,#0b6e4f_0%,#064e3b_72%,#022c22_100%)] border border-amber-300/25 text-white overflow-hidden">
      <div className="px-5 py-3.5 bg-black/30 border-b border-white/15 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-semibold">
            {isBn ? 'ট্যাকটিক্যাল ডাইস ডুয়েল' : 'Tactical Dice Duel'}
          </span>
          <span className="text-white/40">·</span>
          <span className="font-mono text-amber-300 tabular-nums">
            {activeZone.mult.toFixed(2)}x
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-emerald-100/80 tabular-nums">
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <span>{isBn ? `স্টেক: ৳${stake}` : `Stake: ৳${stake}`}</span>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        <div className="relative flex flex-col sm:flex-row items-center justify-between gap-6 p-6 rounded-2xl bg-[radial-gradient(ellipse_at_center,#0b5d44_0%,#043627_100%)] border-2 border-amber-300/35 shadow-[inset_0_8px_28px_rgba(0,0,0,0.6)]">
          <div className="pointer-events-none absolute inset-2 rounded-xl border border-dashed border-amber-200/25" />
          <div className="flex items-center gap-5 relative z-10">
            <DiceFace value={dice[0]} rolling={rolling} />
            <DiceFace value={dice[1]} rolling={rolling} />
          </div>
          <div className="text-center sm:text-right space-y-1 relative z-10">
            <div className="text-xs text-amber-200/80 uppercase tracking-wider font-semibold">
              {isBn ? 'দুই ছক্কার যোগফল' : 'Total Dice Sum'}
            </div>
            <div className="text-4xl font-mono font-bold tabular-nums text-white drop-shadow">
              {dice[0] + dice[1]}
            </div>
            {lastResult && (
              <div
                className={`text-sm font-mono font-semibold tabular-nums ${
                  lastResult.won ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {lastResult.won
                  ? isBn
                    ? `জয়! +৳${lastResult.payout.toFixed(2)}`
                    : `Win! +৳${lastResult.payout.toFixed(2)}`
                  : isBn
                  ? `মিলেনি (-৳${stake})`
                  : `Missed (-৳${stake})`}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-200/80">
            {isBn ? 'টার্গেট জোন নির্বাচন করুন:' : 'Select Prediction Zone:'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                disabled={rolling || busy}
                onClick={() => setZone(z.id)}
                className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer disabled:opacity-50 ${
                  zone === z.id
                    ? 'bg-amber-400/20 border-amber-300 text-white shadow-[0_6px_16px_rgba(251,191,36,0.2)]'
                    : 'bg-black/30 border-amber-200/20 text-emerald-50/85 hover:border-amber-300/50'
                }`}
              >
                <div className="text-xs font-bold">{isBn ? z.labelBn : z.label}</div>
                <div className="font-mono text-xs text-amber-300 font-bold mt-1 tabular-nums">
                  {z.mult.toFixed(2)}x · {z.sub}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {isBn ? 'সম্ভাব্য পেআউট:' : 'Potential Payout:'}{' '}
            <strong className="text-emerald-400">৳{(stake * activeZone.mult).toFixed(2)}</strong>
          </div>
          <button
            type="button"
            onClick={handleSoloRoll}
            disabled={rolling || busy}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {lastResult ? <RotateCcw className="w-4 h-4" /> : <Dices className="w-4 h-4" />}
            {rolling
              ? isBn ? 'রোল হচ্ছে...' : 'Rolling...'
              : isBn ? 'ডাইস রোল করুন' : 'Roll Twin Dice'}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
