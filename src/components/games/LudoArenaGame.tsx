import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { getWinRateBias, rollWeightedDie } from '../../utils/botWinRate';
import { Bot, Crown, Dices, Flag, RotateCcw, Shield, Star, Users } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface LudoArenaGameProps {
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

type TokenMode = 2 | 4;

// 52-cell outer loop on 15x15 grid [row, col]
const OUTER_TRACK: [number, number][] = [
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], // 0..4 (Emerald start = 0)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], // 5..10 (Star = 8)
  [7, 0], // 11
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], // 12..17 (Rose start = 13)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], // 18..23 (Star = 21)
  [0, 7], // 24
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], // 25..30 (Amber start = 26)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 31..36 (Star = 34)
  [7, 14], // 37
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], // 38..43 (Sky start = 39)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 44..49 (Star = 47)
  [14, 7], // 50
  [14, 6] // 51
];

const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

interface SeatGeometry {
  offset: number;
  homeStretch: [number, number][];
  yardSlots: [number, number][];
  homeGoal: [number, number];
  bgClass: string;
  textClass: string;
  labelEn: string;
  labelBn: string;
}

const SEAT_GEOMETRY: SeatGeometry[] = [
  {
    offset: 0,
    homeStretch: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    yardSlots: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
    homeGoal: [7.7, 6.7],
    bgClass: 'bg-emerald-600 text-white',
    textClass: 'text-emerald-400',
    labelEn: 'Emerald',
    labelBn: 'সবুজ'
  },
  {
    offset: 26,
    homeStretch: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    yardSlots: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
    homeGoal: [6.3, 7.3],
    bgClass: 'bg-amber-500 text-slate-950',
    textClass: 'text-amber-400',
    labelEn: 'Amber',
    labelBn: 'হলুদ'
  },
  {
    offset: 13,
    homeStretch: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    yardSlots: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
    homeGoal: [6.6, 6.3],
    bgClass: 'bg-rose-600 text-white',
    textClass: 'text-rose-400',
    labelEn: 'Rose',
    labelBn: 'লাল'
  },
  {
    offset: 39,
    homeStretch: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    yardSlots: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
    homeGoal: [7.4, 7.7],
    bgClass: 'bg-sky-600 text-white',
    textClass: 'text-sky-400',
    labelEn: 'Sky',
    labelBn: 'নীল'
  }
];

function getTrackIndex(seatIdx: number, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  const geom = SEAT_GEOMETRY[seatIdx % SEAT_GEOMETRY.length];
  return (geom.offset + progress) % 52;
}

function getTokenGridCoord(seatIdx: number, progress: number, tokenIdx: number): [number, number] {
  const geom = SEAT_GEOMETRY[seatIdx % SEAT_GEOMETRY.length];
  if (progress === -1) {
    return geom.yardSlots[tokenIdx % geom.yardSlots.length];
  }
  if (progress >= 56) {
    return [geom.homeGoal[0] + (tokenIdx % 2) * 0.2, geom.homeGoal[1] + Math.floor(tokenIdx / 2) * 0.2];
  }
  if (progress >= 51) {
    return geom.homeStretch[progress - 51];
  }
  const idx = getTrackIndex(seatIdx, progress)!;
  return OUTER_TRACK[idx];
}

function getMovableIndices(tokens: number[], roll: number): number[] {
  return tokens
    .map((p, idx) => {
      if (p === 56) return -1;
      if (p === -1) return roll === 6 ? idx : -1;
      return p + roll <= 56 ? idx : -1;
    })
    .filter((idx) => idx !== -1);
}

function pickBestBotMove(
  seatIdx: number,
  allTokens: number[][],
  roll: number,
  movable: number[],
  forfeitedSeats: Set<number>
): number {
  let bestIdx = movable[0];
  let bestScore = -Infinity;
  const botTokens = allTokens[seatIdx];

  for (const idx of movable) {
    const curP = botTokens[idx];
    const nextP = curP === -1 ? 0 : curP + roll;
    let s = nextP;
    const targetTrack = getTrackIndex(seatIdx, nextP);
    if (targetTrack !== null && !SAFE_INDICES.has(targetTrack)) {
      const hitsOpp = allTokens.some((oppToks, oIdx) => {
        if (oIdx === seatIdx || forfeitedSeats.has(oIdx)) return false;
        return oppToks.some((pp) => getTrackIndex(oIdx, pp) === targetTrack);
      });
      if (hitsOpp) s += 500;
    }
    if (nextP === 56) s += 420;
    if (curP === -1) s += 260;
    if (nextP >= 51) s += 160;
    if (targetTrack !== null && SAFE_INDICES.has(targetTrack)) s += 90;
    if (s > bestScore) {
      bestScore = s;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export const LudoArenaGame: React.FC<LudoArenaGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 2,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const [tokenMode, setTokenMode] = useState<TokenMode>(2);
  const [localPlayerCount, setLocalPlayerCount] = useState<number>(
    Math.max(2, Math.min(4, botPlayerCount))
  );
  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'GAME_OVER'>('MENU');
  const [tokensBySeat, setTokensBySeat] = useState<number[][]>(() =>
    Array.from({ length: Math.max(2, Math.min(4, botPlayerCount)) }, () => [-1, -1])
  );
  const [capturesBySeat, setCapturesBySeat] = useState<number[]>(() =>
    Array.from({ length: Math.max(2, Math.min(4, botPlayerCount)) }, () => 0)
  );
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [dice, setDice] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [awaitingMove, setAwaitingMove] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [winnerSeat, setWinnerSeat] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    if (!multiplayer) {
      setPhase('MENU');
    }
  }, [multiplayer]);

  const handleStartMenuGame = () => {
    clearTimers();
    soundFx.click();
    const p = localPlayerCount;
    const mode = tokenMode;
    const initial = Array.from({ length: p }, () => Array.from({ length: mode }, () => -1));
    setTokensBySeat(initial);
    setCapturesBySeat(Array.from({ length: p }, () => 0));
    setTurnSeat(0);
    setDice(null);
    setRolling(false);
    setAwaitingMove(false);
    setWinnerSeat(null);
    setStatusMsg(isBn ? 'আপনার চাল! ছক্কা (Dice) রোল করুন।' : 'Your turn! Roll the die.');
    setPhase('PLAYING');
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  // ---------------- MULTIPLAYER LIVE STATE ----------------
  const isMp = Boolean(multiplayer);
  const mpRoom = multiplayer?.room;
  const mpState = (mpRoom?.gameState || {}) as {
    tokenMode?: TokenMode;
    tokensBySeat?: number[][];
    capturesBySeat?: number[];
    lastDice?: number | null;
    awaitingMove?: boolean;
    lastEvent?: string;
    forfeitedUids?: string[];
  };

  const activeSeatCount = isMp
    ? mpRoom!.seats.length
    : localPlayerCount;

  const activeTokenMode: TokenMode = isMp
    ? mpState.tokenMode === 4
      ? 4
      : 2
    : tokenMode;

  const activeTokensBySeat: number[][] = isMp
    ? mpState.tokensBySeat || mpRoom!.seats.map(() => Array(activeTokenMode).fill(-1))
    : tokensBySeat;

  const activeCapturesBySeat: number[] = isMp
    ? mpState.capturesBySeat || mpRoom!.seats.map(() => 0)
    : capturesBySeat;

  const activeTurnSeat = isMp ? mpRoom!.turnSeat : turnSeat;
  const activeDice = isMp ? (rolling ? dice : mpState.lastDice ?? null) : dice;
  const activeAwaitingMove = isMp ? Boolean(mpState.awaitingMove) : awaitingMove;
  const mpForfeitedUids = useMemo(
    () => new Set<string>(Array.isArray(mpState.forfeitedUids) ? mpState.forfeitedUids : []),
    [mpState.forfeitedUids]
  );

  const mpForfeitedSeatIndices = useMemo(() => {
    const set = new Set<number>();
    if (isMp && mpRoom) {
      mpRoom.seats.forEach((s) => {
        if (mpForfeitedUids.has(s.uid)) set.add(s.seatIndex);
      });
    }
    return set;
  }, [isMp, mpRoom, mpForfeitedUids]);

  const mySeatIdx = isMp ? multiplayer!.mySeatIndex : 0;
  const isMyTurn = isMp
    ? mpRoom!.status === 'playing' && activeTurnSeat === mySeatIdx && !mpForfeitedUids.has(multiplayer!.currentUid)
    : phase === 'PLAYING' && turnSeat === 0;

  const seatDisplayNames = useMemo(() => {
    if (isMp && mpRoom) {
      return mpRoom.seats.map((s) =>
        s.uid === multiplayer!.currentUid
          ? isBn
            ? `${s.displayName} (আপনি)`
            : `${s.displayName} (You)`
          : s.isBot
          ? s.displayName
          : `@${s.username}`
      );
    }
    return Array.from({ length: localPlayerCount }, (_, idx) =>
      idx === 0 ? (isBn ? 'আপনি' : 'You') : isBn ? `বট ${idx}` : `Bot ${idx}`
    );
  }, [isMp, mpRoom, multiplayer, localPlayerCount, isBn]);

  const localWinMult = useMemo(() => {
    const base =
      localPlayerCount === 4
        ? tokenMode === 4
          ? 4.0
          : 3.4
        : localPlayerCount === 3
        ? tokenMode === 4
          ? 3.4
          : 2.8
        : tokenMode === 4
        ? 2.8
        : 2.2;
    return Number((base * payoutScale).toFixed(2));
  }, [localPlayerCount, tokenMode, payoutScale]);

  const nextActiveSeat = (fromSeat: number, count: number, forfeited: Set<number>) => {
    for (let step = 1; step <= count; step++) {
      const cand = (fromSeat + step) % count;
      if (!forfeited.has(cand)) return cand;
    }
    return (fromSeat + 1) % count;
  };

  // ---------------- LOCAL BOT MODE LOGIC ----------------
  const startLocalGame = (mode: TokenMode = tokenMode, players: number = localPlayerCount) => {
    clearTimers();
    soundFx.click();
    const initial = Array.from({ length: players }, () => Array.from({ length: mode }, () => -1));
    setTokenMode(mode);
    setLocalPlayerCount(players);
    setTokensBySeat(initial);
    setCapturesBySeat(Array.from({ length: players }, () => 0));
    setTurnSeat(0);
    setDice(null);
    setRolling(false);
    setAwaitingMove(false);
    setWinnerSeat(null);
    setStatusMsg(isBn ? 'আপনার চাল! ছক্কা (Dice) রোল করুন।' : 'Your turn! Roll the die.');
    setPhase('PLAYING');
  };

  const finishLocalMatch = (winSeat: number, caps: number[], allToks: number[][]) => {
    clearTimers();
    setWinnerSeat(winSeat);
    setPhase('GAME_OVER');
    const won = winSeat === 0;
    if (won) soundFx.win();
    else soundFx.lose();

    const pToks = allToks[0];
    const finishedCount = pToks.filter((v) => v >= 56).length;
    const progressSum = pToks.reduce((s, v) => s + Math.max(0, v), 0);
    const score = won
      ? Math.round(500 + caps[0] * 120 + tokenMode * 150 + (localPlayerCount - 2) * 180)
      : Math.round(100 + finishedCount * 80 + progressSum + caps[0] * 60);
    const payout = won ? Number((stake * localWinMult).toFixed(2)) : 0;

    setBusy(true);
    onFinishRound({
      payout,
      score: Math.max(20, score),
      outcome: won ? 'win' : 'loss'
    }).finally(() => setBusy(false));
  };

  const applyLocalMove = (
    seatIdx: number,
    tokenIdx: number,
    roll: number,
    curToks: number[][],
    curCaps: number[]
  ) => {
    const nextToks = curToks.map((arr) => [...arr]);
    const activeTokens = nextToks[seatIdx];
    const oldProg = activeTokens[tokenIdx];
    const newProg = oldProg === -1 ? 0 : oldProg + roll;
    activeTokens[tokenIdx] = newProg;

    let captured = false;
    const trackIdx = getTrackIndex(seatIdx, newProg);
    if (trackIdx !== null && !SAFE_INDICES.has(trackIdx)) {
      for (let o = 0; o < nextToks.length; o++) {
        if (o === seatIdx) continue;
        nextToks[o].forEach((op, oi) => {
          const opTrack = getTrackIndex(o, op);
          if (opTrack !== null && opTrack === trackIdx) {
            nextToks[o][oi] = -1;
            captured = true;
          }
        });
      }
    }

    const nextCaps = [...curCaps];
    if (captured) nextCaps[seatIdx] = (nextCaps[seatIdx] || 0) + 1;

    setTokensBySeat(nextToks);
    setCapturesBySeat(nextCaps);
    setAwaitingMove(false);

    if (captured) soundFx.ding();
    else soundFx.click();

    if (activeTokens.every((v) => v >= 56)) {
      finishLocalMatch(seatIdx, nextCaps, nextToks);
      return;
    }

    const bonusTurn = roll === 6 || captured || newProg === 56;
    const nextTurn = bonusTurn ? seatIdx : (seatIdx + 1) % nextToks.length;
    setTurnSeat(nextTurn);
    setDice(null);

    if (nextTurn === 0) {
      setStatusMsg(
        bonusTurn
          ? isBn
            ? captured
              ? 'গুটি কাটা হয়েছে! বোনাস চাল—আবার রোল করুন।'
              : 'বোনাস চাল! আবার ছক্কা রোল করুন।'
            : captured
            ? 'Capture bonus! Roll the die again.'
            : 'Bonus turn! Roll the die again.'
          : isBn
          ? 'আপনার চাল! ছক্কা রোল করুন।'
          : 'Your turn! Roll the die.'
      );
    } else {
      const botLabel = seatDisplayNames[nextTurn];
      setStatusMsg(
        bonusTurn
          ? isBn
            ? `${botLabel} বোনাস চাল পেয়েছে...`
            : `${botLabel} earned a bonus turn...`
          : isBn
          ? `${botLabel} চাল দিচ্ছে...`
          : `${botLabel} is rolling...`
      );
      schedule(() => executeLocalBotTurn(nextTurn, nextToks, nextCaps), 620);
    }
  };

  const rollLudoDieForSeat = (seatIdx: number, allToks: number[][]): number => {
    const bias = getWinRateBias(botWinRatePercent);
    const dir = seatIdx === 0 ? bias : -bias;
    if (Math.abs(dir) < 0.04) {
      return Math.floor(Math.random() * 6) + 1;
    }
    const myToks = allToks[seatIdx] || [];
    const weights: [number, number, number, number, number, number] = [1, 1, 1, 1, 1, 1];
    for (let face = 1; face <= 6; face++) {
      const movable = getMovableIndices(myToks, face);
      let utility = (face - 3.5) / 3.5;
      if (movable.length === 0) {
        utility -= 1.0;
      } else {
        let bestFaceBonus = 0;
        for (const tIdx of movable) {
          const curP = myToks[tIdx];
          const nextP = curP === -1 ? 0 : curP + face;
          if (curP === -1 && face === 6) bestFaceBonus = Math.max(bestFaceBonus, 1.5);
          if (nextP === 56) bestFaceBonus = Math.max(bestFaceBonus, 2.2);
          const tt = getTrackIndex(seatIdx, nextP);
          if (tt !== null && !SAFE_INDICES.has(tt)) {
            const captures = allToks.some((oppToks, oIdx) =>
              oIdx !== seatIdx && oppToks.some((op) => getTrackIndex(oIdx, op) === tt)
            );
            if (captures) bestFaceBonus = Math.max(bestFaceBonus, 2.5);
          }
        }
        utility += bestFaceBonus;
      }
      const strength = Math.abs(dir) > 0.9 ? 2.2 : 1.25;
      weights[face - 1] = Math.max(0.06, Math.exp(dir * utility * strength));
    }
    return rollWeightedDie(weights);
  };

  const executeLocalBotTurn = (seatIdx: number, curToks: number[][], curCaps: number[]) => {
    setRolling(true);
    schedule(() => {
      const roll = rollLudoDieForSeat(seatIdx, curToks);
      setDice(roll);
      setRolling(false);
      const movable = getMovableIndices(curToks[seatIdx], roll);
      const botLabel = seatDisplayNames[seatIdx];

      if (movable.length === 0) {
        const nextTurn = (seatIdx + 1) % curToks.length;
        setStatusMsg(
          isBn
            ? `${botLabel} ${roll} পেয়েছে — বৈধ চাল নেই।`
            : `${botLabel} rolled ${roll} — no legal moves.`
        );
        schedule(() => {
          setDice(null);
          setTurnSeat(nextTurn);
          if (nextTurn !== 0) {
            executeLocalBotTurn(nextTurn, curToks, curCaps);
          } else {
            setStatusMsg(isBn ? 'আপনার চাল! ছক্কা রোল করুন।' : 'Your turn! Roll the die.');
          }
        }, 620);
        return;
      }

      const blunderChance = botWinRatePercent > 55 ? ((botWinRatePercent - 50) / 50) * 0.65 : 0;
      const chosenIdx =
        movable.length > 1 && Math.random() < blunderChance
          ? movable[Math.floor(Math.random() * movable.length)]
          : pickBestBotMove(seatIdx, curToks, roll, movable, new Set());
      setStatusMsg(isBn ? `${botLabel} ${roll} চালছে...` : `${botLabel} rolled ${roll}...`);
      schedule(() => {
        applyLocalMove(seatIdx, chosenIdx, roll, curToks, curCaps);
      }, 500);
    }, 340);
  };

  // ---------------- MULTIPLAYER MOVE HELPERS ----------------
  const applyMultiplayerMove = async (seatIdx: number, tokenIdx: number, roll: number) => {
    if (!multiplayer || !mpRoom) return;
    const nextToks = activeTokensBySeat.map((arr) => [...arr]);
    const activeTokens = nextToks[seatIdx];
    const oldProg = activeTokens[tokenIdx];
    const newProg = oldProg === -1 ? 0 : oldProg + roll;
    activeTokens[tokenIdx] = newProg;

    let captured = false;
    const trackIdx = getTrackIndex(seatIdx, newProg);
    if (trackIdx !== null && !SAFE_INDICES.has(trackIdx)) {
      for (let o = 0; o < nextToks.length; o++) {
        if (o === seatIdx || mpForfeitedSeatIndices.has(o)) continue;
        nextToks[o].forEach((op, oi) => {
          const opTrack = getTrackIndex(o, op);
          if (opTrack !== null && opTrack === trackIdx) {
            nextToks[o][oi] = -1;
            captured = true;
          }
        });
      }
    }

    const nextCaps = [...activeCapturesBySeat];
    if (captured) nextCaps[seatIdx] = (nextCaps[seatIdx] || 0) + 1;

    if (captured) soundFx.ding();
    else soundFx.click();

    const actorName = seatDisplayNames[seatIdx];
    const eventText = captured
      ? isBn
        ? `${actorName} (${roll}) গুটি কেটে বোনাস চাল পেয়েছেন!`
        : `${actorName} rolled ${roll}, captured a token & earned bonus roll!`
      : newProg === 56
      ? isBn
        ? `${actorName} ১টি গুটি হোমে পৌঁছেছে!`
        : `${actorName} reached crown home with a token!`
      : roll === 6
      ? isBn
        ? `${actorName} ৬ পেয়েছে — বোনাস চাল!`
        : `${actorName} rolled 6 — bonus turn!`
      : isBn
      ? `${actorName} ${roll} চাল দিয়েছে।`
      : `${actorName} rolled ${roll}.`;

    const nextState: Record<string, unknown> = {
      tokenMode: activeTokenMode,
      tokensBySeat: nextToks,
      capturesBySeat: nextCaps,
      lastDice: null,
      awaitingMove: false,
      lastEvent: eventText,
      forfeitedUids: Array.from(mpForfeitedUids)
    };

    if (activeTokens.every((v) => v >= 56)) {
      const playerScores: Record<string, number> = {};
      mpRoom.seats.forEach((s, idx) => {
        const done = nextToks[idx].filter((v) => v >= 56).length;
        const prog = nextToks[idx].reduce((a, b) => a + Math.max(0, b), 0);
        playerScores[s.uid] = Math.round(done * 200 + prog + (nextCaps[idx] || 0) * 80);
      });
      await multiplayer.onCompleteRoom({
        winnerSeatIndex: seatIdx,
        finalGameState: nextState,
        playerScores
      });
      return;
    }

    const bonusTurn = roll === 6 || captured || newProg === 56;
    const nextTurn = bonusTurn
      ? seatIdx
      : nextActiveSeat(seatIdx, mpRoom.seats.length, mpForfeitedSeatIndices);
    await multiplayer.onSyncMove(nextState, nextTurn);
  };

  // Host drives Bot seats in Live Friend+Bot Rooms
  useEffect(() => {
    if (!isMp || !mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
    const activeSeatObj = mpRoom.seats[mpRoom.turnSeat];
    if (!activeSeatObj || !activeSeatObj.isBot) return;

    const timer = window.setTimeout(async () => {
      const roll = Math.floor(Math.random() * 6) + 1;
      const movable = getMovableIndices(activeTokensBySeat[activeSeatObj.seatIndex], roll);
      if (movable.length === 0) {
        const nextTurn = nextActiveSeat(
          activeSeatObj.seatIndex,
          mpRoom.seats.length,
          mpForfeitedSeatIndices
        );
        await multiplayer.onSyncMove(
          {
            tokenMode: activeTokenMode,
            tokensBySeat: activeTokensBySeat,
            capturesBySeat: activeCapturesBySeat,
            lastDice: null,
            awaitingMove: false,
            lastEvent: isBn
              ? `${activeSeatObj.displayName} ${roll} পেয়েছে — কোনো চাল নেই।`
              : `${activeSeatObj.displayName} rolled ${roll} — no moves.`,
            forfeitedUids: Array.from(mpForfeitedUids)
          },
          nextTurn
        );
        return;
      }
      const bestIdx = pickBestBotMove(
        activeSeatObj.seatIndex,
        activeTokensBySeat,
        roll,
        movable,
        mpForfeitedSeatIndices
      );
      await applyMultiplayerMove(activeSeatObj.seatIndex, bestIdx, roll);
    }, 780);

    return () => window.clearTimeout(timer);
  }, [
    isMp,
    mpRoom?.status,
    mpRoom?.turnSeat,
    mpRoom?.turnSeq,
    multiplayer?.isHost
  ]);

  const handlePlayerRoll = () => {
    if (!isMyTurn || rolling || activeAwaitingMove || busy) return;
    soundFx.click();
    setRolling(true);

    schedule(async () => {
      const roll = isMp ? Math.floor(Math.random() * 6) + 1 : rollLudoDieForSeat(0, tokensBySeat);
      setDice(roll);
      setRolling(false);

      if (isMp && mpRoom && multiplayer) {
        const myToks = activeTokensBySeat[mySeatIdx];
        const movable = getMovableIndices(myToks, roll);
        if (movable.length === 0) {
          const nextTurn = nextActiveSeat(mySeatIdx, mpRoom.seats.length, mpForfeitedSeatIndices);
          await multiplayer.onSyncMove(
            {
              tokenMode: activeTokenMode,
              tokensBySeat: activeTokensBySeat,
              capturesBySeat: activeCapturesBySeat,
              lastDice: null,
              awaitingMove: false,
              lastEvent: isBn
                ? `${seatDisplayNames[mySeatIdx]} ${roll} পেয়েছে — বৈধ চাল নেই।`
                : `${seatDisplayNames[mySeatIdx]} rolled ${roll} — no legal moves.`,
              forfeitedUids: Array.from(mpForfeitedUids)
            },
            nextTurn
          );
          return;
        }
        if (movable.length === 1) {
          await applyMultiplayerMove(mySeatIdx, movable[0], roll);
          return;
        }
        await multiplayer.onSyncMove(
          {
            tokenMode: activeTokenMode,
            tokensBySeat: activeTokensBySeat,
            capturesBySeat: activeCapturesBySeat,
            lastDice: roll,
            awaitingMove: true,
            lastEvent: isBn
              ? `${seatDisplayNames[mySeatIdx]} ${roll} পেয়েছে — গুটি নির্বাচন করছে...`
              : `${seatDisplayNames[mySeatIdx]} rolled ${roll} — choosing token...`,
            forfeitedUids: Array.from(mpForfeitedUids)
          },
          mySeatIdx
        );
        return;
      }

      // Local vs Bot mode
      const movable = getMovableIndices(tokensBySeat[0], roll);
      if (movable.length === 0) {
        const nextTurn = 1 % tokensBySeat.length;
        setStatusMsg(
          isBn
            ? `${roll} এসেছে — কোনো গুটি চালানো সম্ভব নয়। ${seatDisplayNames[nextTurn]}-এর চাল...`
            : `Rolled ${roll} — no movable tokens. ${seatDisplayNames[nextTurn]}'s turn...`
        );
        schedule(() => {
          setDice(null);
          setTurnSeat(nextTurn);
          executeLocalBotTurn(nextTurn, tokensBySeat, capturesBySeat);
        }, 700);
        return;
      }

      if (movable.length === 1) {
        setStatusMsg(
          isBn ? `${roll} এসেছে — চাল হচ্ছে...` : `Rolled ${roll} — moving token...`
        );
        schedule(() => {
          applyLocalMove(0, movable[0], roll, tokensBySeat, capturesBySeat);
        }, 300);
        return;
      }

      setAwaitingMove(true);
      setStatusMsg(
        isBn
          ? `${roll} এসেছে! হাইলাইট করা সবুজ গুটিতে ক্লিক করুন।`
          : `Rolled ${roll}! Click any highlighted emerald token.`
      );
    }, 320);
  };

  const movableMyIndices = useMemo(() => {
    if (!isMyTurn || !activeAwaitingMove || activeDice === null) return new Set<number>();
    return new Set(getMovableIndices(activeTokensBySeat[mySeatIdx] || [], activeDice));
  }, [isMyTurn, activeAwaitingMove, activeDice, activeTokensBySeat, mySeatIdx]);

  const trackMap = useMemo(() => {
    const map = new Map<string, number>();
    OUTER_TRACK.forEach(([r, c], idx) => map.set(`${r},${c}`, idx));
    return map;
  }, []);

  const activeSeatLabel = seatDisplayNames[activeTurnSeat] || '';
  const activeSeatGeom = SEAT_GEOMETRY[activeTurnSeat % SEAT_GEOMETRY.length];
  const displayStatus = isMp
    ? mpState.lastEvent ||
      (isMyTurn
        ? isBn
          ? 'আপনার চাল! ছক্কা রোল করুন।'
          : 'Your turn! Roll the die.'
        : isBn
        ? `${activeSeatLabel}-এর চালের অপেক্ষায়...`
        : `Waiting for ${activeSeatLabel}...`)
    : statusMsg;

  const canSwitchMode =
    !isMp &&
    turnSeat === 0 &&
    tokensBySeat.every((arr) => arr.every((v) => v === -1));

  return (
    <div className="rounded-2xl border-2 border-[#6a3c1d] bg-gradient-to-br from-[#2b170b] via-[#1c0f08] to-[#120904] text-slate-100 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      {!isMp && phase === 'MENU' ? (
        <div className="p-8 sm:p-12 text-center max-w-lg mx-auto space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 mx-auto flex items-center justify-center text-amber-300 shadow-lg">
            <Crown className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="font-display font-extrabold text-2xl text-amber-100">
              {isBn ? 'রয়্যাল লুডু - খেলা শুরু করুন' : 'Royal Ludo - Pre-Game Setup'}
            </h3>
            <p className="text-xs text-amber-200/70">
              {isBn
                ? 'খেলা শুরু হওয়ার আগেই মোট খেলোয়াড় সংখ্যা এবং গুটি সংখ্যা সিলেক্ট করুন। একবার খেলা শুরু হলে এগুলো আর পরিবর্তন করা যাবে না।'
                : 'Select total players and token mode before starting the game. Once started, settings cannot be changed.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-black/40 border border-amber-500/20 space-y-3 text-left">
            <label className="block text-xs font-semibold text-amber-200">
              {isBn ? 'মোট খেলোয়াড় সংখ্যা (Total Players):' : 'Total Players:'}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[2, 3, 4].map((pCnt) => (
                <button
                  key={pCnt}
                  type="button"
                  onClick={() => setLocalPlayerCount(pCnt)}
                  className={`py-3 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                    localPlayerCount === pCnt
                      ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md ring-2 ring-amber-400/50'
                      : 'bg-black/50 text-white/80 border-white/15 hover:bg-black/70'
                  }`}
                >
                  {pCnt} {isBn ? 'জন খেলোয়াড়' : 'Players'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-black/40 border border-amber-500/20 space-y-3 text-left">
            <label className="block text-xs font-semibold text-amber-200">
              {isBn ? 'প্রতি খেলোয়াড়ের গুটি সংখ্যা (Tokens):' : 'Tokens Per Player:'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { mode: 2, labelEn: '2 Tokens (Fast)', labelBn: '২ গুটি (দ্রুত)' },
                { mode: 4, labelEn: '4 Tokens (Classic)', labelBn: '৪ গুটি (ক্লাসিক)' }
              ].map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => setTokenMode(item.mode as TokenMode)}
                  className={`py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    tokenMode === item.mode
                      ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md ring-2 ring-amber-400/50'
                      : 'bg-black/50 text-white/80 border-white/15 hover:bg-black/70'
                  }`}
                >
                  {isBn ? item.labelBn : item.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleStartMenuGame}
              className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 border-b-4 border-amber-800 text-slate-950 font-extrabold text-base shadow-xl hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
            >
              {isBn ? 'খেলা শুরু করুন (Start Match)' : 'Start Match'}
            </button>
          </div>
        </div>
      ) : (
        <>
      <div className="px-5 py-3.5 bg-black/45 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
            <Crown className="w-4 h-4" />
          </div>
          <span className="font-display font-bold tracking-tight text-amber-50">
            {isBn ? 'রয়্যাল লুডু' : 'Royal Ludo'} ({activeSeatCount}P)
          </span>
          <span className="text-amber-500/50">·</span>
          <span className="font-mono text-xs text-emerald-300 font-semibold tabular-nums">
            {isMp
              ? isBn
                ? `পট: ৳${mpRoom!.totalPot.toFixed(2)}`
                : `Pot: ৳${mpRoom!.totalPot.toFixed(2)}`
              : `${localWinMult.toFixed(2)}x ${isBn ? 'জয়' : 'Win'}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-amber-100/80">
          <GameBalanceBadge balance={userBalance} lang={lang} />
          {Array.from({ length: activeSeatCount }).map((_, idx) => {
            const geom = SEAT_GEOMETRY[idx % SEAT_GEOMETRY.length];
            const homeCount = (activeTokensBySeat[idx] || []).filter((v) => v >= 56).length;
            return (
              <span key={idx} className="px-2 py-0.5 rounded bg-black/35 border border-white/10">
                {seatDisplayNames[idx]}:{' '}
                <strong className={geom.textClass}>
                  {homeCount}/{activeTokenMode}
                </strong>
              </span>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* 15x15 Carved Wood-Framed Ludo Board */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="relative w-full max-w-[445px] aspect-square bg-[#fcf6e8] rounded-2xl border-[7px] border-[#6b3a1a] ring-2 ring-amber-400/35 shadow-[0_24px_54px_rgba(0,0,0,0.7),inset_0_0_14px_rgba(90,50,20,0.22)] overflow-hidden select-none">
            <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 rounded-full bg-amber-300/65 z-20" />
            <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-300/65 z-20" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 rounded-full bg-amber-300/65 z-20" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 rounded-full bg-amber-300/65 z-20" />
            <div
              className="grid w-full h-full"
              style={{
                gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
                gridRow: 'auto',
                gridTemplateRows: 'repeat(15, minmax(0, 1fr))'
              }}
            >
              {Array.from({ length: 15 * 15 }).map((_, cellIdx) => {
                const r = Math.floor(cellIdx / 15);
                const c = cellIdx % 15;

                // Top-left Rose Yard (Seat 2)
                if (r < 6 && c < 6) {
                  if (r === 0 && c === 0) {
                    return (
                      <div
                        key={cellIdx}
                        style={{ gridColumn: '1 / 7', gridRow: '1 / 7' }}
                        className="bg-gradient-to-br from-rose-500 to-rose-700 border border-rose-900/40 p-3 flex items-center justify-center shadow-inner"
                      >
                        <div className="w-full h-full rounded-2xl bg-[#fffaf3] border-2 border-rose-200 shadow-inner grid grid-cols-2 gap-2.5 p-2.5">
                          {[0, 1, 2, 3].map((s) => (
                            <div key={s} className="rounded-full bg-rose-100 border-2 border-rose-400/70 shadow-inner" />
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }
                // Top-right Amber Yard (Seat 1)
                if (r < 6 && c > 8) {
                  if (r === 0 && c === 9) {
                    return (
                      <div
                        key={cellIdx}
                        style={{ gridColumn: '10 / 16', gridRow: '1 / 7' }}
                        className="bg-gradient-to-br from-amber-400 to-amber-600 border border-amber-900/40 p-3 flex items-center justify-center shadow-inner"
                      >
                        <div className="w-full h-full rounded-2xl bg-[#fffaf3] border-2 border-amber-200 shadow-inner grid grid-cols-2 gap-2.5 p-2.5">
                          {[0, 1, 2, 3].map((s) => (
                            <div key={s} className="rounded-full bg-amber-100 border-2 border-amber-400/70 shadow-inner" />
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }
                // Bottom-left Emerald Yard (Seat 0)
                if (r > 8 && c < 6) {
                  if (r === 9 && c === 0) {
                    return (
                      <div
                        key={cellIdx}
                        style={{ gridColumn: '1 / 7', gridRow: '10 / 16' }}
                        className="bg-gradient-to-br from-emerald-500 to-emerald-700 border border-emerald-900/40 p-3 flex items-center justify-center shadow-inner"
                      >
                        <div className="w-full h-full rounded-2xl bg-[#fffaf3] border-2 border-emerald-200 shadow-inner grid grid-cols-2 gap-2.5 p-2.5">
                          {[0, 1, 2, 3].map((s) => (
                            <div key={s} className="rounded-full bg-emerald-100 border-2 border-emerald-400/70 shadow-inner" />
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }
                // Bottom-right Sky Yard (Seat 3)
                if (r > 8 && c > 8) {
                  if (r === 9 && c === 9) {
                    return (
                      <div
                        key={cellIdx}
                        style={{ gridColumn: '10 / 16', gridRow: '10 / 16' }}
                        className="bg-gradient-to-br from-sky-500 to-sky-700 border border-sky-900/40 p-3 flex items-center justify-center shadow-inner"
                      >
                        <div className="w-full h-full rounded-2xl bg-[#fffaf3] border-2 border-sky-200 shadow-inner grid grid-cols-2 gap-2.5 p-2.5">
                          {[0, 1, 2, 3].map((s) => (
                            <div key={s} className="rounded-full bg-sky-100 border-2 border-sky-400/70 shadow-inner" />
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }

                // Center Crown with Classic 4-Color Triangular Pinwheel
                if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
                  if (r === 6 && c === 6) {
                    return (
                      <div
                        key={cellIdx}
                        style={{
                          gridColumn: '7 / 10',
                          gridRow: '7 / 10',
                          background:
                            'conic-gradient(from -45deg, #f59e0b 0deg 90deg, #0ea5e9 90deg 180deg, #10b981 180deg 270deg, #e11d48 270deg 360deg)'
                        }}
                        className="border-2 border-amber-900/50 flex flex-col items-center justify-center relative shadow-inner"
                      >
                        <div className="w-9 h-9 rounded-full bg-slate-950/85 border-2 border-amber-300 shadow-lg flex flex-col items-center justify-center text-amber-300">
                          <Crown className="w-4 h-4" />
                        </div>
                      </div>
                    );
                  }
                  return null;
                }

                const tIdx = trackMap.get(`${r},${c}`);
                const isSafe = tIdx !== undefined && SAFE_INDICES.has(tIdx);
                const isEmerald = (c === 7 && r >= 9 && r <= 13) || (r === 13 && c === 6);
                const isAmber = (c === 7 && r >= 1 && r <= 5) || (r === 1 && c === 8);
                const isRose = activeSeatCount >= 3 && ((r === 7 && c >= 1 && c <= 5) || (r === 6 && c === 1));
                const isSky = activeSeatCount >= 4 && ((r === 7 && c >= 9 && c <= 13) || (r === 8 && c === 13));
                const isStartCell =
                  (r === 13 && c === 6) ||
                  (r === 1 && c === 8) ||
                  (activeSeatCount >= 3 && r === 6 && c === 1) ||
                  (activeSeatCount >= 4 && r === 8 && c === 13);

                let cellBg = 'bg-[#fcf7ec]';
                if (isEmerald) cellBg = 'bg-emerald-500 text-white';
                else if (isAmber) cellBg = 'bg-amber-400 text-slate-900';
                else if (isRose) cellBg = 'bg-rose-500 text-white';
                else if (isSky) cellBg = 'bg-sky-500 text-white';
                else if (isSafe) cellBg = 'bg-amber-100 text-amber-800';

                return (
                  <div
                    key={cellIdx}
                    className={`border-[0.5px] border-amber-900/20 flex items-center justify-center ${cellBg}`}
                  >
                    {isSafe && !isStartCell && <Star className="w-3 h-3 opacity-75 fill-current" />}
                    {isStartCell && <Shield className="w-3 h-3 opacity-90" />}
                  </div>
                );
              })}
            </div>

            {/* Render Sculpted 3D Pawn Tokens Overlay for All Active Seats */}
            <div className="absolute inset-0 pointer-events-none">
              {activeTokensBySeat.map((toks, sIdx) => {
                const geom = SEAT_GEOMETRY[sIdx % SEAT_GEOMETRY.length];
                const isMine = sIdx === mySeatIdx;

                return toks.map((prog, tIdx) => {
                  const [r, c] = getTokenGridCoord(sIdx, prog, tIdx);
                  const sameCount = toks.filter((p2, i2) => i2 < tIdx && p2 === prog && prog >= 0).length;
                  const stackShift = (sIdx % 2 === 0 ? -1 : 1) * sameCount * 1.2;
                  const topPct = ((r + 0.5) / 15) * 100 + stackShift;
                  const leftPct = ((c + 0.5) / 15) * 100 + stackShift;
                  const canMove = isMine && movableMyIndices.has(tIdx);

                  return (
                    <button
                      key={`seat-${sIdx}-tok-${tIdx}`}
                      type="button"
                      disabled={!canMove}
                      onClick={() => {
                        if (!canMove || activeDice === null) return;
                        if (isMp) {
                          void applyMultiplayerMove(mySeatIdx, tIdx, activeDice);
                        } else {
                          applyLocalMove(0, tIdx, activeDice, tokensBySeat, capturesBySeat);
                        }
                      }}
                      style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-[5.9%] h-[5.9%] rounded-full ${geom.bgClass} border-2 text-[8px] font-mono font-extrabold shadow-[inset_0_2px_4px_rgba(255,255,255,0.7),0_4px_7px_rgba(0,0,0,0.5)] flex items-center justify-center transition-all duration-200 ${
                        canMove
                          ? 'pointer-events-auto border-yellow-200 ring-4 ring-yellow-300 scale-125 cursor-pointer z-20 shadow-[0_0_14px_rgba(253,224,71,0.85)]'
                          : 'border-white/95 z-10'
                      }`}
                    >
                      <span className="w-[74%] h-[74%] rounded-full border border-white/55 flex items-center justify-center leading-none">
                        {sIdx === mySeatIdx ? tIdx + 1 : `P${sIdx + 1}`}
                      </span>
                    </button>
                  );
                });
              })}
            </div>
          </div>
        </div>

        {/* Turn Controls & Tactile Dice Tray */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-2xl bg-[#180c06]/85 border border-amber-500/25 space-y-3 shadow-[inset_0_2px_12px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between text-xs text-amber-200/85">
              <span className="flex items-center gap-1.5">
                {isMp && <Users className="w-3.5 h-3.5 text-emerald-400" />}
                {isBn ? 'বর্তমান চাল' : 'Active Turn'}
              </span>
              <span className={`font-bold ${activeSeatGeom.textClass}`}>
                {activeSeatLabel} ({isBn ? activeSeatGeom.labelBn : activeSeatGeom.labelEn})
              </span>
            </div>

            <div className="text-sm font-medium text-amber-50 min-h-[40px] flex items-center">
              {displayStatus}
            </div>

            <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-amber-500/15">
              <button
                type="button"
                onClick={handlePlayerRoll}
                disabled={!isMyTurn || rolling || activeAwaitingMove || busy}
                aria-label="Roll Dice"
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-[#fffefb] via-[#f6f0e2] to-[#dfd3bb] border-2 border-amber-200/90 shadow-[inset_0_-4px_8px_rgba(120,100,70,0.35),inset_0_2px_4px_rgba(255,255,255,0.9),0_8px_18px_rgba(0,0,0,0.5)] flex items-center justify-center transition-transform p-1.5 ${
                  rolling ? 'animate-spin' : isMyTurn && !activeAwaitingMove ? 'cursor-pointer hover:scale-105 ring-2 ring-amber-300' : ''
                }`}
              >
                {rolling ? (
                  <Dices className="w-7 h-7 text-amber-700" />
                ) : activeDice ? (
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    {({
                      1: [[50, 50]],
                      2: [[28, 28], [72, 72]],
                      3: [[28, 28], [50, 50], [72, 72]],
                      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
                      5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
                      6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]]
                    }[activeDice] || [[50, 50]]).map(([cx, cy], pIdx) => (
                      <circle
                        key={pIdx}
                        cx={cx}
                        cy={cy}
                        r={activeDice === 1 ? 13 : 9.5}
                        fill={activeDice === 1 || activeDice === 6 ? '#be123c' : '#0f172a'}
                      />
                    ))}
                  </svg>
                ) : (
                  <Dices className="w-7 h-7 text-slate-800" />
                )}
              </button>

              <button
                type="button"
                onClick={handlePlayerRoll}
                disabled={!isMyTurn || rolling || activeAwaitingMove || busy}
                className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-b-[3px] border-emerald-800 hover:brightness-110 active:translate-y-0.5 text-slate-950 text-sm font-extrabold shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Dices className="w-4 h-4" />
                {rolling
                  ? isBn
                    ? 'রোল হচ্ছে...'
                    : 'Rolling...'
                  : activeAwaitingMove && isMyTurn
                  ? isBn
                    ? 'গুটি নির্বাচন করুন'
                    : 'Select Token'
                  : isBn
                  ? 'ডাইস রোল করুন'
                  : 'Roll Die'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {Array.from({ length: activeSeatCount }).map((_, idx) => {
              const geom = SEAT_GEOMETRY[idx % SEAT_GEOMETRY.length];
              const isSeatTurn = activeTurnSeat === idx && phase !== 'GAME_OVER';
              return (
                <div
                  key={idx}
                  className={`p-3 rounded-xl bg-[#180c06]/80 border transition-colors ${
                    isSeatTurn ? 'border-amber-400/60 ring-1 ring-amber-400/40' : 'border-amber-500/20'
                  }`}
                >
                  <div className="text-amber-100/70 truncate">
                    {seatDisplayNames[idx]} {isBn ? 'ক্যাপচার' : 'Captures'}
                  </div>
                  <div className={`font-mono text-base font-bold mt-0.5 tabular-nums ${geom.textClass}`}>
                    {activeCapturesBySeat[idx] || 0}
                  </div>
                </div>
              );
            })}
          </div>

          {isMp && mpRoom?.status === 'playing' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void multiplayer?.onForfeitRoom()}
              className="w-full py-2.5 px-4 rounded-lg border border-rose-500/30 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Flag className="w-3.5 h-3.5" />
              {isBn ? 'ম্যাচ ছেড়ে দিন (Forfeit)' : 'Forfeit Match'}
            </button>
          )}

          {!isMp && phase === 'GAME_OVER' && winnerSeat !== null && (
            <div
              className={`p-5 rounded-xl border space-y-3 ${
                winnerSeat === 0
                  ? 'bg-emerald-950/50 border-emerald-700'
                  : 'bg-rose-950/40 border-rose-800'
              }`}
            >
              <div className="font-display font-bold text-lg text-white">
                {winnerSeat === 0
                  ? isBn
                    ? `অভিনন্দন! আপনি জিতেছেন (+৳${(stake * localWinMult).toFixed(2)})`
                    : `Victory! You won +৳${(stake * localWinMult).toFixed(2)}`
                  : isBn
                  ? `${seatDisplayNames[winnerSeat]} এই ম্যাচ জিতেছে!`
                  : `${seatDisplayNames[winnerSeat]} won this match!`}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPhase('MENU')}
                className="w-full py-2.5 px-4 rounded-lg bg-white text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isBn ? 'আবার খেলুন' : 'Play Again'}
              </button>
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
