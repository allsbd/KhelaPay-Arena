import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { getWinRateBias, rollWeightedDie } from '../../utils/botWinRate';
import { Dices, Trophy, Flag, ArrowUpRight, AlertTriangle, RotateCcw, Users, Bot } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface SnakesLaddersGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (result: { payout: number; score: number; outcome: 'win' | 'loss' }) => Promise<void>;
}

const LADDERS: Record<number, number> = {
  4: 25,
  13: 46,
  33: 49,
  42: 63,
  50: 69,
  62: 81,
  74: 92,
};

const SNAKES: Record<number, number> = {
  27: 5,
  40: 3,
  43: 18,
  54: 31,
  66: 45,
  76: 58,
  89: 53,
  99: 41,
};

const SEAT_THEMES = [
  {
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/25',
    card: 'bg-emerald-500/10 border-emerald-500/25',
    text: 'text-emerald-500',
    en: 'Emerald',
    bn: 'সবুজ'
  },
  {
    dot: 'bg-amber-400',
    badge: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
    card: 'bg-amber-500/10 border-amber-500/25',
    text: 'text-amber-500',
    en: 'Amber',
    bn: 'হলুদ'
  },
  {
    dot: 'bg-rose-500',
    badge: 'bg-rose-500/15 text-rose-500 border-rose-500/25',
    card: 'bg-rose-500/10 border-rose-500/25',
    text: 'text-rose-500',
    en: 'Rose',
    bn: 'লাল'
  },
  {
    dot: 'bg-sky-400',
    badge: 'bg-sky-500/15 text-sky-500 border-sky-500/25',
    card: 'bg-sky-500/10 border-sky-500/25',
    text: 'text-sky-500',
    en: 'Sky',
    bn: 'নীল'
  }
];

function squareToCoords(sq: number): { row: number; col: number; cx: number; cy: number } {
  const clamped = Math.max(1, Math.min(100, sq));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10);
  const row = 9 - rowFromBottom;
  const rawCol = zeroBased % 10;
  const col = rowFromBottom % 2 === 0 ? rawCol : 9 - rawCol;
  return {
    row,
    col,
    cx: col * 10 + 5,
    cy: row * 10 + 5,
  };
}

export const SnakesLaddersGame: React.FC<SnakesLaddersGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 2,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound,
}) => {
  const isBn = lang === 'bn';
  const isMp = Boolean(multiplayer);
  const mpRoom = multiplayer?.room;
  const mpState = (mpRoom?.gameState || {}) as {
    positions?: number[];
    lastDice?: number | null;
    lastEvent?: string;
    forfeitedUids?: string[];
  };

  const clampedBotCount = Math.max(2, Math.min(4, botPlayerCount));
  const seatCount = isMp ? mpRoom!.seats.length : clampedBotCount;

  const [positions, setPositions] = useState<number[]>(() => Array(clampedBotCount).fill(1));
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [lastDice, setLastDice] = useState<number | null>(null);
  const [animating, setAnimating] = useState<boolean>(false);
  const [animPositions, setAnimPositions] = useState<number[] | null>(null);
  const [rolling, setRolling] = useState<boolean>(false);
  const [statusLog, setStatusLog] = useState<string>(
    isBn ? 'ছক্কা ঘুরিয়ে ১০০ ঘরে পৌঁছান! মইয়ে উঠুন, সাপ এড়িয়ে চলুন।' : 'Roll the dice to reach square 100 first!'
  );
  const [outcomeMsg, setOutcomeMsg] = useState<{ won: boolean; payout: number; winnerLabel: string } | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef<boolean>(true);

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

  useEffect(() => {
    if (isMp) return;
    clearTimers();
    setPositions(Array(clampedBotCount).fill(1));
    setTurnSeat(0);
    setLastDice(null);
    setAnimating(false);
    setAnimPositions(null);
    setRolling(false);
    setOutcomeMsg(null);
    setSubmitting(false);
    setStatusLog(
      isBn ? 'ছক্কা ঘুরিয়ে ১০০ ঘরে পৌঁছান! মইয়ে উঠুন, সাপ এড়িয়ে চলুন।' : 'Roll the dice to reach square 100 first!'
    );
  }, [clampedBotCount, isBn, isMp]);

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

  const activePositions: number[] = animPositions
    ? animPositions
    : isMp
      ? (Array.isArray(mpState.positions) && mpState.positions.length === seatCount
          ? mpState.positions
          : Array(seatCount).fill(1))
      : positions;

  const activeTurnSeat = isMp ? mpRoom!.turnSeat : turnSeat;
  const displayDice = isMp ? (rolling ? lastDice : mpState.lastDice ?? null) : lastDice;
  const displayLog = isMp && mpState.lastEvent ? mpState.lastEvent : statusLog;

  const activePositionsRef = useRef(activePositions);
  activePositionsRef.current = activePositions;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  };

  const botWinMultiplier = Number(((seatCount === 2 ? 2.0 : seatCount === 3 ? 2.7 : 3.4) * payoutScale).toFixed(2));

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

  const resetGame = () => {
    if (isMp) return;
    clearTimers();
    setPositions(Array(clampedBotCount).fill(1));
    setTurnSeat(0);
    setLastDice(null);
    setAnimating(false);
    setAnimPositions(null);
    setRolling(false);
    setSubmitting(false);
    setOutcomeMsg(null);
    setStatusLog(isBn ? 'ছক্কা ঘুরিয়ে ১০০ ঘরে পৌঁছান! মইয়ে উঠুন, সাপ এড়িয়ে চলুন।' : 'Roll the dice to reach square 100 first!');
  };

  const finishBotMatch = useCallback(
    async (winnerIdx: number, finalPositions: number[]) => {
      if (submitting || outcomeMsg) return;
      setSubmitting(true);
      const won = winnerIdx === 0;
      const payout = won ? Number((stake * botWinMultiplier).toFixed(2)) : 0;
      const maxOpp = Math.max(1, ...finalPositions.slice(1));
      const score = won ? 1000 + Math.max(0, 100 - maxOpp) * 8 : finalPositions[0] * 6;
      const winnerLabel = getSeatLabel(winnerIdx);
      setOutcomeMsg({ won, payout, winnerLabel });
      if (won) soundFx.win();
      else soundFx.lose();
      try {
        await onFinishRound({ payout, score, outcome: won ? 'win' : 'loss' });
      } finally {
        if (mountedRef.current) setSubmitting(false);
      }
    },
    [botWinMultiplier, getSeatLabel, onFinishRound, outcomeMsg, stake, submitting]
  );

  const getNextActiveSeat = useCallback(
    (current: number) => {
      for (let off = 1; off <= seatCount; off++) {
        const cand = (current + off) % seatCount;
        if (!isMp || !mpForfeitedSeats.has(cand)) return cand;
      }
      return (current + 1) % seatCount;
    },
    [isMp, mpForfeitedSeats, seatCount]
  );

  const canActSeat = (sIdx: number) => {
    if (animating || rolling || submitting || outcomeMsg) return false;
    if (!isMp) return sIdx === turnSeat;
    if (mpRoom?.status !== 'playing' || activeTurnSeat !== sIdx) return false;
    const seat = mpRoom.seats[sIdx];
    if (!seat) return false;
    if (seat.isBot) return Boolean(multiplayer?.isHost);
    return seat.uid === multiplayer?.currentUid;
  };

  const executeRoll = useCallback(
    (moverSeat: number) => {
      if (animating || rolling || submitting || outcomeMsg) return;
      setRolling(true);
      soundFx.card();
      let rolled = Math.floor(Math.random() * 6) + 1;
      if (!isMp) {
        const bias = getWinRateBias(botWinRatePercent); // -1..+1
        const dir = moverSeat === 0 ? bias : -bias;
        if (Math.abs(dir) >= 0.04) {
          const curSq = activePositionsRef.current[moverSeat] ?? 1;
          const weights: [number, number, number, number, number, number] = [1, 1, 1, 1, 1, 1];
          for (let face = 1; face <= 6; face++) {
            const raw = curSq + face;
            const target = raw > 100 ? 100 - (raw - 100) : raw;
            let utility = (face - 3.5) / 3.5;
            if (target === 100) utility += 3.0;
            else if (LADDERS[target]) utility += 2.0;
            else if (SNAKES[target]) utility -= 2.2;
            const strength = Math.abs(dir) > 0.9 ? 2.4 : 1.3;
            weights[face - 1] = Math.max(0.05, Math.exp(dir * utility * strength));
          }
          rolled = rollWeightedDie(weights);
        }
      }
      setLastDice(rolled);

      schedule(() => {
        setRolling(false);
        setAnimating(true);

        const basePositions = [...activePositionsRef.current];
        const startPos = basePositions[moverSeat] ?? 1;
        const rawTarget = startPos + rolled;
        const targetAfterRoll = rawTarget > 100 ? 100 - (rawTarget - 100) : rawTarget;

        const steps: number[] = [];
        if (rawTarget <= 100) {
          for (let s = startPos + 1; s <= rawTarget; s++) steps.push(s);
        } else {
          for (let s = startPos + 1; s <= 100; s++) steps.push(s);
          for (let s = 99; s >= targetAfterRoll; s--) steps.push(s);
        }

        steps.forEach((sq, idx) => {
          schedule(() => {
            soundFx.click();
            const hopArr = [...basePositions];
            hopArr[moverSeat] = sq;
            setAnimPositions(hopArr);

            if (idx === steps.length - 1) {
              let finalSq = sq;
              let eventNote = '';
              if (LADDERS[sq]) {
                finalSq = LADDERS[sq];
                eventNote = isBn
                  ? `মই বেয়ে ${sq} থেকে ${finalSq}-এ উঠেছে!`
                  : `Climbed ladder ${sq} -> ${finalSq}!`;
              } else if (SNAKES[sq]) {
                finalSq = SNAKES[sq];
                eventNote = isBn
                  ? `সাপে কেটে ${sq} থেকে ${finalSq}-এ নেমেছে!`
                  : `Snake bite ${sq} -> ${finalSq}!`;
              }

              const commitTurn = async () => {
                const finalArr = [...basePositions];
                finalArr[moverSeat] = finalSq;
                const actorLabel = getSeatLabel(moverSeat);
                const bonusTurn = rolled === 6 && finalSq !== 100;
                const summary = `${actorLabel}: ${rolled}${eventNote ? ` — ${eventNote}` : ''}${
                  bonusTurn ? (isBn ? ' (৬! বোনাস চাল)' : ' (6! Bonus roll)') : ''
                }`;

                setAnimPositions(null);
                setAnimating(false);

                if (finalSq === 100) {
                  if (isMp && multiplayer && mpRoom) {
                    setSubmitting(true);
                    const playerScores: Record<string, number> = {};
                    mpRoom.seats.forEach((s, sIdx) => {
                      if (!s.isBot) {
                        playerScores[s.uid] = (finalArr[sIdx] || 1) * 10 + (sIdx === moverSeat ? 400 : 0);
                      }
                    });
                    try {
                      await multiplayer.onCompleteRoom({
                        winnerSeatIndex: moverSeat,
                        finalGameState: {
                          positions: finalArr,
                          lastDice: rolled,
                          lastEvent: summary,
                          forfeitedUids: Array.from(mpForfeitedUids)
                        },
                        playerScores,
                        note: `${mpRoom.gameId}: ${getSeatLabel(moverSeat)} reached Square 100!`
                      });
                    } finally {
                      if (mountedRef.current) setSubmitting(false);
                    }
                  } else {
                    setPositions(finalArr);
                    setStatusLog(summary);
                    void finishBotMatch(moverSeat, finalArr);
                  }
                  return;
                }

                const nextTurn = bonusTurn ? moverSeat : getNextActiveSeat(moverSeat);
                if (isMp && multiplayer) {
                  setSubmitting(true);
                  try {
                    await multiplayer.onSyncMove(
                      {
                        positions: finalArr,
                        lastDice: rolled,
                        lastEvent: summary,
                        forfeitedUids: Array.from(mpForfeitedUids)
                      },
                      nextTurn
                    );
                  } finally {
                    if (mountedRef.current) setSubmitting(false);
                  }
                } else {
                  setPositions(finalArr);
                  setStatusLog(summary);
                  setTurnSeat(nextTurn);
                }
              };

              if (finalSq !== sq) {
                schedule(() => {
                  const specialArr = [...basePositions];
                  specialArr[moverSeat] = finalSq;
                  setAnimPositions(specialArr);
                  void commitTurn();
                }, 240);
              } else {
                void commitTurn();
              }
            }
          }, (idx + 1) * 130);
        });
      }, 320);
    },
    [
      animating,
      botWinRatePercent,
      finishBotMatch,
      getNextActiveSeat,
      getSeatLabel,
      isBn,
      isMp,
      mpForfeitedUids,
      mpRoom,
      multiplayer,
      outcomeMsg,
      rolling,
      submitting
    ]
  );

  // Bot auto-turn scheduler (works for Bot seats in solo multi-bot AND host-controlled Bot seats in Friend Room)
  useEffect(() => {
    if (animating || rolling || submitting || outcomeMsg) return;
    if (isMp) {
      if (!mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
      const seat = mpRoom.seats[activeTurnSeat];
      if (!seat || !seat.isBot) return;
    } else {
      if (activeTurnSeat === 0) return;
    }

    const id = window.setTimeout(() => {
      if (mountedRef.current) executeRoll(activeTurnSeat);
    }, 650);
    return () => window.clearTimeout(id);
  }, [activeTurnSeat, animating, executeRoll, isMp, mpRoom, multiplayer?.isHost, outcomeMsg, rolling, submitting]);

  // Build 100 cells from top-left (row 0, col 0) down to bottom-right
  const boardCells: number[] = [];
  for (let row = 0; row < 10; row++) {
    const rowFromBottom = 9 - row;
    for (let col = 0; col < 10; col++) {
      const offset = rowFromBottom % 2 === 0 ? col + 1 : 10 - col;
      boardCells.push(rowFromBottom * 10 + offset);
    }
  }

  const isMyTurn = isMp
    ? mpRoom?.status === 'playing' && activeTurnSeat === multiplayer?.mySeatIndex && !animating && !rolling && !submitting
    : activeTurnSeat === 0 && !animating && !rolling && !outcomeMsg;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col lg:flex-row gap-5 items-center lg:items-start justify-center p-2">
      {/* Classic Tabletop Wood-Framed 10x10 Board */}
      <div className="relative w-full max-w-[465px] aspect-square rounded-2xl overflow-hidden border-[7px] border-[#6b3d1e] ring-2 ring-amber-400/35 shadow-[0_24px_60px_rgba(0,0,0,0.6)] bg-[#fdf6e7] select-none">
        <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 rounded-full bg-amber-300/70 z-30" />
        <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-300/70 z-30" />
        <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 rounded-full bg-amber-300/70 z-30" />
        <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 rounded-full bg-amber-300/70 z-30" />
        <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
          {boardCells.map((sq) => {
            const isLadderStart = Boolean(LADDERS[sq]);
            const isSnakeStart = Boolean(SNAKES[sq]);
            const colorCycle = sq % 4;
            const occupants = activePositions
              .map((pos, sIdx) => ({ pos, sIdx }))
              .filter((item) => item.pos === sq);

            const classicSquareBg =
              sq === 100
                ? 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-slate-950 font-black'
                : isLadderStart
                  ? 'bg-[#d9f4e6] text-emerald-950'
                  : isSnakeStart
                    ? 'bg-[#ffe1e4] text-rose-950'
                    : colorCycle === 0
                      ? 'bg-[#fff3d6] text-amber-950/80'
                      : colorCycle === 1
                        ? 'bg-[#e6f3fb] text-sky-950/75'
                        : colorCycle === 2
                          ? 'bg-[#fffaf0] text-amber-950/75'
                          : 'bg-[#fde9d9] text-orange-950/75';

            return (
              <div
                key={sq}
                className={`relative border border-amber-900/15 flex flex-col items-center justify-center text-[10px] font-bold ${classicSquareBg}`}
              >
                <span className="leading-none tabular-nums z-10">{sq === 100 ? '★100' : sq}</span>
                {isLadderStart && <ArrowUpRight className="w-2.5 h-2.5 text-emerald-700 opacity-85" />}
                {isSnakeStart && <AlertTriangle className="w-2.5 h-2.5 text-rose-700 opacity-85" />}

                {occupants.length > 0 && (
                  <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 z-20 pointer-events-none p-0.5">
                    {occupants.map(({ sIdx }) => {
                      const theme = SEAT_THEMES[sIdx % SEAT_THEMES.length];
                      const isActiveMover = sIdx === activeTurnSeat;
                      return (
                        <span
                          key={sIdx}
                          className={`${occupants.length > 2 ? 'w-3 h-3' : 'w-4 h-4'} rounded-full ${theme.dot} border-2 border-white shadow-[0_2px_5px_rgba(0,0,0,0.55),inset_0_1px_2px_rgba(255,255,255,0.7)] flex items-center justify-center ${
                            isActiveMover ? 'ring-2 ring-amber-300 scale-125 z-30' : ''
                          }`}
                        >
                          <span className="w-1 h-1 rounded-full bg-white/70" />
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Realistic Wooden Ladders & Curved Patterned Snakes SVG */}
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-95">
          {Object.entries(LADDERS).map(([fromStr, to]) => {
            const a = squareToCoords(Number(fromStr));
            const b = squareToCoords(to);
            const dx = b.cx - a.cx;
            const dy = b.cy - a.cy;
            const len = Math.hypot(dx, dy) || 1;
            const nx = (-dy / len) * 1.45;
            const ny = (dx / len) * 1.45;
            const steps = Math.max(3, Math.floor(len / 4.8));
            return (
              <g key={`lad_${fromStr}`}>
                <line x1={a.cx - nx + 0.4} y1={a.cy - ny + 0.5} x2={b.cx - nx + 0.4} y2={b.cy - ny + 0.5} stroke="rgba(0,0,0,0.3)" strokeWidth="1.2" strokeLinecap="round" />
                <line x1={a.cx + nx + 0.4} y1={a.cy + ny + 0.5} x2={b.cx + nx + 0.4} y2={b.cy + ny + 0.5} stroke="rgba(0,0,0,0.3)" strokeWidth="1.2" strokeLinecap="round" />
                <line x1={a.cx - nx} y1={a.cy - ny} x2={b.cx - nx} y2={b.cy - ny} stroke="#78350f" strokeWidth="1.05" strokeLinecap="round" />
                <line x1={a.cx + nx} y1={a.cy + ny} x2={b.cx + nx} y2={b.cy + ny} stroke="#78350f" strokeWidth="1.05" strokeLinecap="round" />
                {Array.from({ length: steps - 1 }).map((_, idx) => {
                  const t = (idx + 1) / steps;
                  const rx = a.cx + dx * t;
                  const ry = a.cy + dy * t;
                  return (
                    <line
                      key={idx}
                      x1={rx - nx}
                      y1={ry - ny}
                      x2={rx + nx}
                      y2={ry + ny}
                      stroke="#d97706"
                      strokeWidth="0.75"
                    />
                  );
                })}
              </g>
            );
          })}
          {Object.entries(SNAKES).map(([fromStr, to]) => {
            const a = squareToCoords(Number(fromStr));
            const b = squareToCoords(to);
            const c1x = a.cx + (b.cx - a.cx) * 0.3 + 6.2;
            const c1y = a.cy + (b.cy - a.cy) * 0.3;
            const c2x = a.cx + (b.cx - a.cx) * 0.7 - 6.2;
            const c2y = a.cy + (b.cy - a.cy) * 0.7;
            return (
              <g key={`snk_${fromStr}`}>
                <path
                  d={`M ${a.cx + 0.4} ${a.cy + 0.6} C ${c1x + 0.4} ${c1y + 0.6}, ${c2x + 0.4} ${c2y + 0.6}, ${b.cx + 0.4} ${b.cy + 0.6}`}
                  fill="none"
                  stroke="rgba(0,0,0,0.32)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${a.cx} ${a.cy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.cx} ${b.cy}`}
                  fill="none"
                  stroke="#881337"
                  strokeWidth="2.35"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${a.cx} ${a.cy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.cx} ${b.cy}`}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth="1.25"
                  strokeDasharray="1.6 1.6"
                  strokeLinecap="round"
                />
                <line x1={a.cx} y1={a.cy - 2} x2={a.cx - 0.6} y2={a.cy - 3.6} stroke="#ef4444" strokeWidth="0.4" />
                <line x1={a.cx} y1={a.cy - 2} x2={a.cx + 0.6} y2={a.cy - 3.6} stroke="#ef4444" strokeWidth="0.4" />
                <ellipse cx={a.cx} cy={a.cy} rx="2.4" ry="2.1" fill="#be123c" stroke="#4c0519" strokeWidth="0.55" />
                <circle cx={a.cx - 0.75} cy={a.cy - 0.55} r="0.5" fill="#fef08a" />
                <circle cx={a.cx + 0.75} cy={a.cy - 0.55} r="0.5" fill="#fef08a" />
              </g>
            );
          })}
        </svg>

        {outcomeMsg && !isMp && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-30 space-y-4">
            <Trophy className={`w-12 h-12 ${outcomeMsg.won ? 'text-emerald-400' : 'text-rose-400'}`} />
            <div>
              <h3 className="text-2xl font-black text-white mb-1">
                {outcomeMsg.won
                  ? isBn ? '১০০ ঘরে জয়!' : 'Square 100 Victory!'
                  : isBn ? `${outcomeMsg.winnerLabel} জিতেছে` : `${outcomeMsg.winnerLabel} Reached 100 First`}
              </h3>
              <p className="text-sm text-slate-300">
                {outcomeMsg.won
                  ? isBn
                    ? `আপনি জিতেছেন ৳${outcomeMsg.payout.toFixed(2)}`
                    : `You won ৳${outcomeMsg.payout.toFixed(2)}`
                  : isBn
                    ? 'আবার চেষ্টা করুন!'
                    : 'Try another race!'}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={resetGame}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm transition-colors shadow-lg cursor-pointer flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'আবার খেলুন' : 'Play Again'}
            </button>
          </div>
        )}
      </div>

      {/* Controls & Info Panel */}
      <div className="w-full max-w-[460px] lg:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              {isMp ? <Users className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              <span>
                {isMp
                  ? isBn ? `বন্ধুদের সাপ-মই (${mpRoom?.roomCode})` : `Friend Race (${mpRoom?.roomCode})`
                  : isBn ? `সাপ ও মই (${seatCount}P · ${botWinMultiplier}x)` : `Snakes & Ladders (${seatCount}P · ${botWinMultiplier}x)`}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {isMp
                ? isBn ? `পট: ৳${mpRoom?.totalPot.toFixed(2)} · স্টেক ৳${stake}` : `Pot: ৳${mpRoom?.totalPot.toFixed(2)} · Stake ৳${stake}`
                : isBn ? `বাজি: ৳${stake.toFixed(2)}` : `Stake: ৳${stake.toFixed(2)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 justify-end">
            <GameBalanceBadge balance={userBalance} lang={lang} tone="adaptive" />
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold border ${
                SEAT_THEMES[activeTurnSeat % SEAT_THEMES.length].badge
              }`}
            >
              {isMyTurn ? (isBn ? 'আপনার চাল' : 'Your Turn') : getSeatLabel(activeTurnSeat)}
            </span>
          </div>
        </div>

        {/* 2-4 Player Square Positions */}
        <div className="grid grid-cols-2 gap-2.5">
          {Array.from({ length: seatCount }).map((_, sIdx) => {
            const theme = SEAT_THEMES[sIdx % SEAT_THEMES.length];
            const isActive = activeTurnSeat === sIdx;
            const forfeited = isMp && mpForfeitedSeats.has(sIdx);
            return (
              <div
                key={sIdx}
                className={`rounded-xl border p-2.5 transition-all ${theme.card} ${
                  isActive ? 'ring-2 ring-emerald-400/70' : ''
                } ${forfeited ? 'opacity-45' : ''}`}
              >
                <div className={`flex items-center gap-1.5 text-xs font-semibold truncate ${theme.text}`}>
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dot}`} />
                  <span className="truncate">{getSeatLabel(sIdx)}</span>
                </div>
                <p className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                  {activePositions[sIdx] ?? 1}{' '}
                  <span className="text-[11px] font-normal text-slate-500">/ 100</span>
                </p>
              </div>
            );
          })}
        </div>

        {/* Dice display with real SVG die face */}
        <div className="flex items-center justify-between bg-amber-50/80 dark:bg-slate-800/85 border border-amber-200 dark:border-slate-700 rounded-xl px-4 py-2.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {isBn ? 'শেষ ছক্কা:' : 'Last Roll:'}
          </span>
          <div className="flex items-center gap-2.5">
            {displayDice && !rolling && (
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#fffefb] to-[#e7decb] border border-amber-300 shadow-sm p-1">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  {({
                    1: [[50, 50]],
                    2: [[28, 28], [72, 72]],
                    3: [[28, 28], [50, 50], [72, 72]],
                    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
                    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
                    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
                  }[displayDice] || [[50, 50]]).map(([cx, cy], idx) => (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r={displayDice === 1 ? 13 : 9.5}
                      fill={displayDice === 1 || displayDice === 6 ? '#be123c' : '#0f172a'}
                    />
                  ))}
                </svg>
              </div>
            )}
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
              {rolling ? '...' : displayDice ?? '—'}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 rounded-xl px-3 py-2 min-h-[40px]">
          {displayLog}
        </p>

        <button
          type="button"
          disabled={!canActSeat(isMp ? multiplayer!.mySeatIndex : 0) || !isMyTurn}
          onClick={() => executeRoll(isMp ? multiplayer!.mySeatIndex : 0)}
          className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Dices className="w-5 h-5" />
          {rolling
            ? isBn ? 'ছক্কা ঘুরছে...' : 'Rolling...'
            : isMyTurn
              ? isBn ? 'ছক্কা ঘোরান' : 'Roll Dice'
              : isBn ? `${getSeatLabel(activeTurnSeat)}-এর চাল...` : `${getSeatLabel(activeTurnSeat)}'s Turn...`}
        </button>

        <button
          type="button"
          disabled={submitting || !!outcomeMsg}
          onClick={() => {
            if (isMp && multiplayer) {
              setSubmitting(true);
              void multiplayer.onForfeitRoom().finally(() => {
                if (mountedRef.current) setSubmitting(false);
              });
            } else {
              void finishBotMatch(1, activePositions);
            }
          }}
          className="w-full py-2 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
        >
          <Flag className="w-3.5 h-3.5" />
          {isBn ? 'খেলা ছাড়ুন' : 'Forfeit Match'}
        </button>
      </div>
    </div>
  );
};
