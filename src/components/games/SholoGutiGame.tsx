import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate } from '../../utils/botWinRate';
import { Bot, Flag, RotateCcw, Shield, Users } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface SholoGutiGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

// -1 = empty, 0 = Seat 0 (Emerald, bottom), 1 = Seat 1 (Amber, top)
type BeadVal = -1 | 0 | 1;

interface NodeDef {
  id: number;
  x: number;
  y: number;
}

const NODES: NodeDef[] = [
  // Top outer (0, 1, 2)
  { id: 0, x: 110, y: 40 },
  { id: 1, x: 210, y: 40 },
  { id: 2, x: 310, y: 40 },
  // Top inner (3, 4, 5)
  { id: 3, x: 160, y: 95 },
  { id: 4, x: 210, y: 95 },
  { id: 5, x: 260, y: 95 },
  // 5x5 Grid rows (6..30)
  ...[0, 1, 2, 3, 4].flatMap((r) =>
    [0, 1, 2, 3, 4].map((c) => ({
      id: 6 + r * 5 + c,
      x: 70 + c * 70,
      y: 150 + r * 65
    }))
  ),
  // Bottom inner (31, 32, 33)
  { id: 31, x: 160, y: 465 },
  { id: 32, x: 210, y: 465 },
  { id: 33, x: 260, y: 465 },
  // Bottom outer (34, 35, 36)
  { id: 34, x: 110, y: 520 },
  { id: 35, x: 210, y: 520 },
  { id: 36, x: 310, y: 520 }
];

const EDGES: [number, number][] = (() => {
  const list: [number, number][] = [];
  const add = (a: number, b: number) => list.push([a, b]);

  add(0, 1); add(1, 2);
  add(3, 4); add(4, 5);
  add(0, 3); add(3, 8);
  add(1, 4); add(4, 8);
  add(2, 5); add(5, 8);

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const id = 6 + r * 5 + c;
      if (c < 4) add(id, id + 1);
      if (r < 4) add(id, id + 5);
      if ((r + c) % 2 === 0) {
        if (r < 4 && c < 4) add(id, id + 6);
        if (r < 4 && c > 0) add(id, id + 4);
      }
    }
  }

  add(28, 31); add(31, 34);
  add(28, 32); add(32, 35);
  add(28, 33); add(33, 36);
  add(31, 32); add(32, 33);
  add(34, 35); add(35, 36);

  return list;
})();

const ADJ: Record<number, number[]> = {};
NODES.forEach((n) => (ADJ[n.id] = []));
EDGES.forEach(([a, b]) => {
  ADJ[a].push(b);
  ADJ[b].push(a);
});

const JUMP_TRIPLES: [number, number, number][] = (() => {
  const triples: [number, number, number][] = [];
  for (let mid = 0; mid < NODES.length; mid++) {
    const neighbors = ADJ[mid];
    for (let i = 0; i < neighbors.length; i++) {
      for (let j = i + 1; j < neighbors.length; j++) {
        const a = NODES[neighbors[i]];
        const m = NODES[mid];
        const b = NODES[neighbors[j]];
        const dx1 = m.x - a.x;
        const dy1 = m.y - a.y;
        const dx2 = b.x - m.x;
        const dy2 = b.y - m.y;
        if (dx1 === dx2 && dy1 === dy2) {
          triples.push([a.id, mid, b.id]);
          triples.push([b.id, mid, a.id]);
        }
      }
    }
  }
  return triples;
})();

function createInitialBoard(): BeadVal[] {
  const b: BeadVal[] = Array(37).fill(-1);
  for (let i = 0; i <= 15; i++) b[i] = 1; // Top Seat 1
  for (let i = 21; i <= 36; i++) b[i] = 0; // Bottom Seat 0
  return b;
}

function getCapturesFrom(board: BeadVal[], from: number, side: 0 | 1) {
  const opp: 0 | 1 = side === 0 ? 1 : 0;
  return JUMP_TRIPLES.filter(
    ([a, mid, to]) => a === from && board[mid] === opp && board[to] === -1
  ).map(([, mid, to]) => ({ mid, to }));
}

function getSlidesFrom(board: BeadVal[], from: number) {
  return ADJ[from].filter((to) => board[to] === -1);
}

function hasAnyMove(board: BeadVal[], side: 0 | 1) {
  for (let i = 0; i < 37; i++) {
    if (board[i] === side) {
      if (getCapturesFrom(board, i, side).length > 0 || getSlidesFrom(board, i).length > 0) {
        return true;
      }
    }
  }
  return false;
}

export const SholoGutiGame: React.FC<SholoGutiGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMp = Boolean(multiplayer);
  const mpRoom = multiplayer?.room;
  const mpState = (mpRoom?.gameState || {}) as {
    board?: number[];
    quietMoves?: number;
    lastEvent?: string;
    forfeitedUids?: string[];
  };

  const mySeat: 0 | 1 = isMp && multiplayer?.mySeatIndex === 1 ? 1 : 0;
  const oppSeat: 0 | 1 = mySeat === 0 ? 1 : 0;

  const [board, setBoard] = useState<BeadVal[]>(() => createInitialBoard());
  const [chainBoard, setChainBoard] = useState<BeadVal[] | null>(null);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [chainNode, setChainNode] = useState<number | null>(null);
  const [quietMoves, setQuietMoves] = useState(0);
  const [gameOver, setGameOver] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [busy, setBusy] = useState(false);

  const botTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  const mpTurnSeat: 0 | 1 = mpRoom?.turnSeat === 1 ? 1 : 0;
  const activeBoard: BeadVal[] = chainBoard
    ? chainBoard
    : isMp
      ? (Array.isArray(mpState.board) && mpState.board.length === 37
          ? (mpState.board as BeadVal[])
          : createInitialBoard())
      : board;

  const activeTurn: 0 | 1 = isMp ? mpTurnSeat : turn;
  const activeQuietMoves = isMp ? mpState.quietMoves ?? 0 : quietMoves;
  const mpForfeitedUids = useMemo(
    () => (Array.isArray(mpState.forfeitedUids) ? mpState.forfeitedUids : []),
    [mpState.forfeitedUids]
  );

  // Clear local selection when turn switches remotely
  useEffect(() => {
    if (isMp && mpTurnSeat !== mySeat) {
      setSelected(null);
      setChainNode(null);
      setChainBoard(null);
    }
  }, [isMp, mpTurnSeat, mySeat]);

  const winMult = Number((2.4 * payoutScale).toFixed(2));
  const seat0Count = activeBoard.filter((b) => b === 0).length;
  const seat1Count = activeBoard.filter((b) => b === 1).length;
  const myCount = mySeat === 0 ? seat0Count : seat1Count;
  const oppCount = oppSeat === 0 ? seat0Count : seat1Count;

  const isMyTurn = isMp
    ? mpRoom?.status === 'playing' && activeTurn === mySeat && !busy
    : activeTurn === 0 && !gameOver && !busy;

  const legalMoves = useMemo(() => {
    if (!isMyTurn || selected === null) {
      return { slides: new Set<number>(), captures: new Map<number, number>() };
    }
    const caps = new Map<number, number>();
    getCapturesFrom(activeBoard, selected, mySeat).forEach((c) => caps.set(c.to, c.mid));
    const slides = chainNode !== null ? new Set<number>() : new Set(getSlidesFrom(activeBoard, selected));
    return { slides, captures: caps };
  }, [activeBoard, chainNode, isMyTurn, mySeat, selected]);

  const finishBotGame = (outcome: 'win' | 'loss' | 'draw', finalBoard: BeadVal[]) => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    setGameOver(outcome);
    if (outcome === 'win') soundFx.win();
    else if (outcome === 'loss') soundFx.lose();
    else soundFx.ding();

    const pLeft = finalBoard.filter((b) => b === 0).length;
    const bLeft = finalBoard.filter((b) => b === 1).length;
    const capturedByPlayer = 16 - bLeft;
    const score =
      outcome === 'win'
        ? Math.round(700 + pLeft * 40)
        : outcome === 'draw'
        ? Math.round(250 + capturedByPlayer * 20)
        : Math.round(80 + capturedByPlayer * 20);

    const payout =
      outcome === 'win'
        ? Number((stake * winMult).toFixed(2))
        : outcome === 'draw'
        ? stake
        : 0;

    setBusy(true);
    onFinishRound({ payout, score, outcome }).finally(() => {
      if (mountedRef.current) setBusy(false);
    });
  };

  const resetGame = () => {
    if (isMp) return;
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    soundFx.click();
    setBoard(createInitialBoard());
    setChainBoard(null);
    setTurn(0);
    setSelected(null);
    setChainNode(null);
    setQuietMoves(0);
    setGameOver(null);
  };

  const computeBestBotSeq = (curBoard: BeadVal[], botSide: 0 | 1) => {
    const opp: 0 | 1 = botSide === 0 ? 1 : 0;
    type BotSeq = { steps: { from: number; to: number; mid?: number }[]; score: number };
    const allSeqs: BotSeq[] = [];

    const exploreCaptures = (
      b: BeadVal[],
      pos: number,
      steps: { from: number; to: number; mid?: number }[],
      depth: number
    ) => {
      const caps = getCapturesFrom(b, pos, botSide);
      if (caps.length === 0 || depth >= 4) {
        if (steps.length > 0) {
          allSeqs.push({ steps, score: steps.length * 200 + (36 - pos) * 2 });
        }
        return;
      }
      for (const c of caps) {
        const nb = [...b];
        nb[pos] = -1;
        nb[c.mid] = -1;
        nb[c.to] = botSide;
        exploreCaptures(nb, c.to, [...steps, { from: pos, to: c.to, mid: c.mid }], depth + 1);
      }
    };

    for (let i = 0; i < 37; i++) {
      if (curBoard[i] === botSide) {
        exploreCaptures(curBoard, i, [], 0);
      }
    }

    if (allSeqs.length === 0) {
      for (let i = 0; i < 37; i++) {
        if (curBoard[i] === botSide) {
          const slides = getSlidesFrom(curBoard, i);
          for (const to of slides) {
            const nb = [...curBoard];
            nb[i] = -1;
            nb[to] = botSide;
            let vulnerable = false;
            for (const [a, mid, land] of JUMP_TRIPLES) {
              if (mid === to && nb[a] === opp && nb[land] === -1) {
                vulnerable = true;
                break;
              }
            }
            const centerDist = Math.abs(NODES[to].x - 210) + Math.abs(NODES[to].y - 280);
            const s = (vulnerable ? -120 : 40) + (botSide === 1 ? (to > i ? 18 : 0) : (to < i ? 18 : 0)) - centerDist * 0.08 + Math.random() * 4;
            allSeqs.push({ steps: [{ from: i, to }], score: s });
          }
        }
      }
    }

    if (allSeqs.length === 0) return null;
    allSeqs.sort((a, b) => b.score - a.score);
    if (!isMp && allSeqs.length > 1) {
      const rate = clampBotWinRate(botWinRatePercent);
      if (rate > 55) {
        const weakChance = ((rate - 50) / 50) * 0.85;
        if (Math.random() < weakChance) {
          const tailStart = Math.max(1, Math.floor(allSeqs.length * 0.45));
          return allSeqs[tailStart + Math.floor(Math.random() * (allSeqs.length - tailStart))];
        }
      }
    }
    return allSeqs[0];
  };

  // Bot turn (local Bot mode OR Host-controlled Bot seat if room was filled with bot)
  useEffect(() => {
    if (gameOver || busy) return;
    if (isMp) {
      if (!mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
      const activeSeatObj = mpRoom.seats[activeTurn];
      if (!activeSeatObj || !activeSeatObj.isBot) return;
    } else {
      if (activeTurn !== 1) return;
    }

    botTimerRef.current = window.setTimeout(async () => {
      if (!mountedRef.current) return;
      const botSide = activeTurn;
      const opp: 0 | 1 = botSide === 0 ? 1 : 0;
      const chosen = computeBestBotSeq(activeBoard, botSide);

      if (!chosen) {
        if (isMp && multiplayer && mpRoom) {
          const playerScores: Record<string, number> = {};
          mpRoom.seats.forEach((s) => {
            if (!s.isBot) {
              const left = activeBoard.filter((b) => b === s.seatIndex).length;
              playerScores[s.uid] = left * 40 + (s.seatIndex === opp ? 500 : 0);
            }
          });
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: opp,
            finalGameState: {
              board: activeBoard,
              quietMoves: activeQuietMoves,
              lastEvent: isBn ? 'বটের আর কোনো চাল নেই!' : 'Bot has no legal moves left!',
              forfeitedUids: mpForfeitedUids
            },
            playerScores
          });
        } else {
          finishBotGame('win', activeBoard);
        }
        return;
      }

      const nextBoard = [...activeBoard];
      let hadCapture = false;
      for (const st of chosen.steps) {
        nextBoard[st.from] = -1;
        if (st.mid !== undefined) {
          nextBoard[st.mid] = -1;
          hadCapture = true;
        }
        nextBoard[st.to] = botSide;
      }

      if (hadCapture) soundFx.ding();
      else soundFx.click();

      const nextQuiet = hadCapture ? 0 : activeQuietMoves + 1;
      const oppLeft = nextBoard.filter((b) => b === opp).length;
      const botLeft = nextBoard.filter((b) => b === botSide).length;

      if (isMp && multiplayer && mpRoom) {
        if (oppLeft === 0 || !hasAnyMove(nextBoard, opp)) {
          const playerScores: Record<string, number> = {};
          mpRoom.seats.forEach((s) => {
            if (!s.isBot) playerScores[s.uid] = nextBoard.filter((b) => b === s.seatIndex).length * 40;
          });
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: botSide,
            finalGameState: {
              board: nextBoard,
              quietMoves: nextQuiet,
              lastEvent: isBn ? 'বট জয়ী হয়েছে' : 'Bot won the board',
              forfeitedUids: mpForfeitedUids
            },
            playerScores
          });
          return;
        }
        if (nextQuiet >= 60) {
          const winIdx = botLeft >= oppLeft ? botSide : opp;
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winIdx,
            finalGameState: {
              board: nextBoard,
              quietMoves: nextQuiet,
              lastEvent: isBn ? 'সর্বোচ্চ গুটির হিসাবে জয় নির্ধারিত!' : 'Resolved by remaining beads!',
              forfeitedUids: mpForfeitedUids
            }
          });
          return;
        }
        await multiplayer.onSyncMove(
          {
            board: nextBoard,
            quietMoves: nextQuiet,
            lastEvent: hadCapture
              ? isBn ? 'বট গুটি কেটেছে' : 'Bot captured a bead'
              : isBn ? 'বট গুটি চাল দিয়েছে' : 'Bot moved a bead',
            forfeitedUids: mpForfeitedUids
          },
          opp
        );
      } else {
        setBoard(nextBoard);
        setQuietMoves(nextQuiet);
        if (oppLeft === 0 || !hasAnyMove(nextBoard, 0)) {
          finishBotGame('loss', nextBoard);
          return;
        }
        if (nextQuiet >= 60) {
          finishBotGame(oppLeft > botLeft ? 'win' : oppLeft < botLeft ? 'loss' : 'draw', nextBoard);
          return;
        }
        setTurn(0);
      }
    }, 550);

    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [activeBoard, activeQuietMoves, activeTurn, busy, gameOver, isBn, isMp, mpForfeitedUids, mpRoom, multiplayer]);

  const commitPlayerTurn = async (nextBoard: BeadVal[], nextQuiet: number, captured: boolean) => {
    setSelected(null);
    setChainNode(null);
    setChainBoard(null);

    const oppLeft = nextBoard.filter((b) => b === oppSeat).length;
    const mineLeft = nextBoard.filter((b) => b === mySeat).length;

    if (isMp && multiplayer && mpRoom) {
      setBusy(true);
      try {
        const oppHasMove = oppLeft > 0 && hasAnyMove(nextBoard, oppSeat);
        if (!oppHasMove) {
          const playerScores: Record<string, number> = {};
          mpRoom.seats.forEach((s) => {
            if (!s.isBot) {
              const cnt = nextBoard.filter((b) => b === s.seatIndex).length;
              playerScores[s.uid] = cnt * 45 + (s.seatIndex === mySeat ? 500 : 0);
            }
          });
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: mySeat,
            finalGameState: {
              board: nextBoard,
              quietMoves: nextQuiet,
              lastEvent: isBn ? '১৬ গুটি জয়!' : 'Sholo Guti Victory!',
              forfeitedUids: mpForfeitedUids
            },
            playerScores,
            note: `sholo_guti victory!`
          });
          return;
        }
        if (nextQuiet >= 60) {
          const winSeat = mineLeft >= oppLeft ? mySeat : oppSeat;
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winSeat,
            finalGameState: {
              board: nextBoard,
              quietMoves: nextQuiet,
              lastEvent: isBn ? 'বেশি গুটির হিসাবে জয়!' : 'Decided by remaining beads!',
              forfeitedUids: mpForfeitedUids
            }
          });
          return;
        }

        await multiplayer.onSyncMove(
          {
            board: nextBoard,
            quietMoves: nextQuiet,
            lastEvent: captured
              ? isBn ? 'গুটি কাটা হয়েছে!' : 'Bead captured!'
              : isBn ? 'গুটি সরানো হয়েছে' : 'Bead moved',
            forfeitedUids: mpForfeitedUids
          },
          oppSeat
        );
      } finally {
        if (mountedRef.current) setBusy(false);
      }
      return;
    }

    // Local Bot Mode
    setBoard(nextBoard);
    setQuietMoves(nextQuiet);
    if (oppLeft === 0 || !hasAnyMove(nextBoard, 1)) {
      finishBotGame('win', nextBoard);
      return;
    }
    if (nextQuiet >= 60) {
      finishBotGame(mineLeft > oppLeft ? 'win' : mineLeft < oppLeft ? 'loss' : 'draw', nextBoard);
      return;
    }
    setTurn(1);
  };

  const handleNodeClick = (nodeId: number) => {
    if (!isMyTurn) return;

    if (chainNode !== null) {
      const capMid = legalMoves.captures.get(nodeId);
      if (capMid !== undefined) {
        const nb = [...activeBoard];
        nb[chainNode] = -1;
        nb[capMid] = -1;
        nb[nodeId] = mySeat;
        soundFx.ding();

        const further = getCapturesFrom(nb, nodeId, mySeat);
        if (further.length > 0 && nb.filter((b) => b === oppSeat).length > 0) {
          setChainBoard(nb);
          setSelected(nodeId);
          setChainNode(nodeId);
        } else {
          void commitPlayerTurn(nb, 0, true);
        }
      }
      return;
    }

    if (activeBoard[nodeId] === mySeat) {
      soundFx.click();
      setSelected(nodeId === selected ? null : nodeId);
      return;
    }

    if (selected !== null && activeBoard[nodeId] === -1) {
      const capMid = legalMoves.captures.get(nodeId);
      if (capMid !== undefined) {
        const nb = [...activeBoard];
        nb[selected] = -1;
        nb[capMid] = -1;
        nb[nodeId] = mySeat;
        soundFx.ding();

        const further = getCapturesFrom(nb, nodeId, mySeat);
        if (further.length > 0 && nb.filter((b) => b === oppSeat).length > 0) {
          setChainBoard(nb);
          setSelected(nodeId);
          setChainNode(nodeId);
        } else {
          void commitPlayerTurn(nb, 0, true);
        }
        return;
      }

      if (legalMoves.slides.has(nodeId)) {
        const nb = [...activeBoard];
        nb[selected] = -1;
        nb[nodeId] = mySeat;
        soundFx.click();
        void commitPlayerTurn(nb, activeQuietMoves + 1, false);
      }
    }
  };

  const getDisplayXY = (node: NodeDef) =>
    mySeat === 1 ? { x: 420 - node.x, y: 560 - node.y } : { x: node.x, y: node.y };

  const beadsWithCapture = useMemo(() => {
    const set = new Set<number>();
    if (!isMyTurn || gameOver) return set;
    NODES.forEach((node) => {
      if (activeBoard[node.id] === mySeat) {
        const caps = getCapturesFrom(activeBoard, node.id, mySeat);
        if (caps.length > 0) set.add(node.id);
      }
    });
    return set;
  }, [activeBoard, gameOver, isMyTurn, mySeat]);

  const oppName = isMp && mpRoom
    ? `@${mpRoom.seats[oppSeat]?.username || 'Opponent'}`
    : isBn ? 'বট' : 'Bot';

  return (
    <div className="rounded-2xl border-2 border-[#6e3f20] bg-gradient-to-br from-[#2d180c] via-[#1c0f07] to-[#120904] text-slate-100 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
      <div className="px-5 py-3.5 bg-black/45 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          {isMp ? <Users className="w-4 h-4 text-emerald-400" /> : <Bot className="w-4 h-4 text-emerald-400" />}
          <span className="font-display font-bold text-amber-50">
            {isMp
              ? isBn ? `১৬ গুটি · বন্ধু রুম (${mpRoom?.roomCode})` : `Sholo Guti · Room (${mpRoom?.roomCode})`
              : isBn ? '১৬ গুটি (ষোল গুটি)' : 'Sholo Guti (16 Beads)'}
          </span>
          <span className="text-amber-500/50">·</span>
          <span className="font-mono text-xs text-emerald-300 font-semibold tabular-nums">
            {isMp
              ? isBn ? `পট ৳${mpRoom?.totalPot.toFixed(2)}` : `Pot ৳${mpRoom?.totalPot.toFixed(2)}`
              : `${winMult.toFixed(2)}x ${isBn ? 'জয়' : 'Win'}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <span className={mySeat === 0 ? 'text-emerald-300' : 'text-amber-300'}>
            {isBn ? 'আপনার গুটি:' : 'Your Beads:'} <strong>{myCount}</strong>
          </span>
          <span className={oppSeat === 0 ? 'text-emerald-300' : 'text-amber-300'}>
            {oppName}: <strong>{oppCount}</strong>
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex justify-center">
          <div className="w-full max-w-[395px] rounded-2xl bg-gradient-to-b from-[#552d15] to-[#2e170a] border-[6px] border-[#7b4623] ring-2 ring-amber-400/25 p-3 shadow-[0_22px_54px_rgba(0,0,0,0.7),inset_0_0_24px_rgba(0,0,0,0.5)] relative">
            <span className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-amber-300/60" />
            <span className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300/60" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-amber-300/60" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300/60" />
            <svg viewBox="0 0 420 560" className="w-full h-auto select-none">
              <defs>
                <radialGradient id="teakBoardGrad" cx="50%" cy="48%" r="72%">
                  <stop offset="0%" stopColor="#482512" />
                  <stop offset="65%" stopColor="#31180b" />
                  <stop offset="100%" stopColor="#200f06" />
                </radialGradient>
                <pattern id="woodGrainPattern" width="420" height="24" patternUnits="userSpaceOnUse">
                  <path d="M0 6 Q140 2 280 7 T420 5" fill="none" stroke="#c89254" strokeOpacity="0.06" strokeWidth="1" />
                  <path d="M0 16 Q180 20 320 14 T420 17" fill="none" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.2" />
                </pattern>
                <radialGradient id="gutiEmerald" cx="32%" cy="28%" r="70%">
                  <stop offset="0%" stopColor="#a7f3d0" />
                  <stop offset="45%" stopColor="#059669" />
                  <stop offset="100%" stopColor="#022c22" />
                </radialGradient>
                <radialGradient id="gutiAmber" cx="32%" cy="28%" r="70%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="48%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#451a03" />
                </radialGradient>
                <filter id="beadShadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.65" />
                </filter>
              </defs>

              <rect x="8" y="8" width="404" height="544" rx="16" fill="url(#teakBoardGrad)" stroke="#d49b57" strokeOpacity="0.45" strokeWidth="2" />
              <rect x="8" y="8" width="404" height="544" rx="16" fill="url(#woodGrainPattern)" />
              <rect x="14" y="14" width="392" height="532" rx="12" fill="none" stroke="#eab676" strokeOpacity="0.2" strokeWidth="1" />

              {EDGES.map(([a, b], idx) => {
                const pa = getDisplayXY(NODES[a]);
                const pb = getDisplayXY(NODES[b]);
                return (
                  <g key={idx}>
                    <line
                      x1={pa.x}
                      y1={pa.y + 1.4}
                      x2={pb.x}
                      y2={pb.y + 1.4}
                      stroke="#140802"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeOpacity="0.6"
                    />
                    <line
                      x1={pa.x}
                      y1={pa.y}
                      x2={pb.x}
                      y2={pb.y}
                      stroke="#eab676"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeOpacity="0.78"
                    />
                  </g>
                );
              })}

              {NODES.map((node) => {
                const { x, y } = getDisplayXY(node);
                const occ = activeBoard[node.id];
                const isSelected = selected === node.id;
                const isSlideTarget = legalMoves.slides.has(node.id);
                const isCapTarget = legalMoves.captures.has(node.id);

                return (
                  <g
                    key={node.id}
                    onClick={() => handleNodeClick(node.id)}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={y} r="19" fill="transparent" />

                    <circle
                      cx={x}
                      cy={y}
                      r={isCapTarget ? 12 : isSlideTarget ? 10 : 5}
                      fill={
                        isCapTarget
                          ? '#f43f5e'
                          : isSlideTarget
                          ? '#10b981'
                          : '#f3d092'
                      }
                      fillOpacity={isCapTarget || isSlideTarget ? 0.35 : 0.78}
                      stroke={isCapTarget ? '#fb7185' : isSlideTarget ? '#34d399' : '#6b3b1c'}
                      strokeWidth={isCapTarget || isSlideTarget ? 2.5 : 1}
                    />

                    {occ !== -1 && (
                      <g filter="url(#beadShadow)">
                        {beadsWithCapture.has(node.id) && (
                          <circle
                            cx={x}
                            cy={y}
                            r="17"
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="2.5"
                            strokeDasharray="4 2"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 15 : 13}
                          fill={occ === 0 ? 'url(#gutiEmerald)' : 'url(#gutiAmber)'}
                          stroke={isSelected ? '#fef08a' : '#fffbeb'}
                          strokeOpacity={isSelected ? 1 : 0.7}
                          strokeWidth={isSelected ? 3.5 : 1.8}
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 8.5 : 7.5}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity="0.28"
                          strokeWidth="1.2"
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-xl bg-[#180c06]/85 border border-amber-500/25 space-y-2 shadow-[inset_0_2px_10px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between text-xs text-amber-200/75">
              <span>{isBn ? 'অবস্থা' : 'Turn Status'}</span>
              <span className={isMyTurn ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {isMyTurn
                  ? isBn
                    ? `আপনার চাল (${mySeat === 0 ? 'সবুজ' : 'হলুদ'})`
                    : `Your Turn (${mySeat === 0 ? 'Emerald' : 'Amber'})`
                  : isBn
                    ? `${oppName} চাল দিচ্ছে...`
                    : `${oppName}'s Turn...`}
              </span>
            </div>
            {beadsWithCapture.size > 0 && selected === null && isMyTurn && (
              <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 p-2 rounded-lg bg-amber-500/15 border border-amber-400/35">
                <span>⚡</span>
                <span>
                  {isBn
                    ? 'ক্যাপচার সুযোগ! সোনালী রিং চিহ্নিত গুটিতে চাপ দিয়ে লাফিয়ে খান।'
                    : 'Jump available! Tap golden-ringed bead to capture opponent.'}
                </span>
              </div>
            )}
            <p className="text-xs text-amber-50/90 leading-relaxed">
              {chainNode !== null
                ? isBn
                  ? 'চেইন জাম্প সক্রিয়! আরেকটি গুটি খান অথবা চাল শেষ করুন।'
                  : 'Multi-capture chain active! Jump another bead or finish turn.'
                : isMp && mpState.lastEvent
                  ? mpState.lastEvent
                  : isBn
                    ? 'আপনার গুটিতে ক্লিক করে পাশের ফাঁকা বিন্দুতে সরান অথবা প্রতিপক্ষের গুটির ওপর দিয়ে লাফিয়ে কাটুন।'
                    : 'Click your bead to slide 1 step or jump over an adjacent opponent bead to capture it.'}
            </p>
            {chainNode !== null && chainBoard && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void commitPlayerTurn(chainBoard, 0, true)}
                className="mt-2 w-full py-2 px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                {isBn ? 'চেইন শেষ করে চাল ছাড়ুন' : 'Finish Chain Turn'}
              </button>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#180c06]/70 border border-amber-500/20 text-xs text-amber-100/75 space-y-1.5">
            <div className="flex items-center gap-1.5 text-amber-100 font-semibold">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isBn ? 'নিয়মাবলি' : 'Strategy Rules'}</span>
            </div>
            <div>
              {isBn
                ? `• ${mySeat === 0 ? 'সবুজ' : 'হলুদ'}: আপনার গুটি (নিচের দিকে) · ${oppSeat === 0 ? 'সবুজ' : 'হলুদ'}: ${oppName}`
                : `• ${mySeat === 0 ? 'Emerald' : 'Amber'}: Your beads (bottom) · ${oppSeat === 0 ? 'Emerald' : 'Amber'}: ${oppName}`}
            </div>
            <div>
              {isBn
                ? '• লাল বৃত্ত: ক্যাপচার জাম্প · সবুজ বৃত্ত: সাধারণ চাল'
                : '• Rose ring: Capture jump · Emerald ring: Safe slide'}
            </div>
          </div>

          {!gameOver && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (isMp && multiplayer) {
                  setBusy(true);
                  void multiplayer.onForfeitRoom().finally(() => {
                    if (mountedRef.current) setBusy(false);
                  });
                } else {
                  finishBotGame('loss', activeBoard);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
            >
              <Flag className="w-3.5 h-3.5" />
              {isBn ? 'ম্যাচ ছেড়ে দিন (Resign)' : 'Resign Match'}
            </button>
          )}

          {gameOver && !isMp && (
            <div
              className={`p-5 rounded-xl border space-y-3 ${
                gameOver === 'win'
                  ? 'bg-emerald-950/50 border-emerald-700'
                  : gameOver === 'draw'
                  ? 'bg-slate-800 border-slate-600'
                  : 'bg-rose-950/40 border-rose-800'
              }`}
            >
              <div className="font-display font-bold text-base text-white">
                {gameOver === 'win'
                  ? isBn
                    ? `অভিনন্দন! ১৬ গুটি জয় (+৳${(stake * winMult).toFixed(2)})`
                    : `Victory! +৳${(stake * winMult).toFixed(2)}`
                  : gameOver === 'draw'
                  ? isBn
                    ? 'ম্যাচ ড্র হয়েছে (স্টেক ফেরত)'
                    : 'Match Draw (Stake Returned)'
                  : isBn
                  ? 'বট জয়ী হয়েছে!'
                  : 'Bot Won This Round'}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={resetGame}
                className="w-full py-2.5 px-4 rounded-lg bg-white text-slate-900 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isBn ? 'আবার খেলুন' : 'Play Again'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
