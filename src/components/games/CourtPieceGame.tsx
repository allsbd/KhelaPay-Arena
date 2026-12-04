import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { Crown, Flame, RotateCcw, Shield } from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  createStandardDeck,
  PlayingCard,
  PlayingCardData,
  rankOrderHighAce,
  shuffleCardList,
  SuitSymbol,
  TableSeatPod
} from './PlayingCard';
import { GameBalanceBadge } from './GameBalanceBadge';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

const SUIT_ORDER: Record<SuitSymbol, number> = { '♠': 0, '♥': 1, '♣': 2, '♦': 3 };

function sortHand(hand: PlayingCardData[]): PlayingCardData[] {
  return [...hand].sort(
    (a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank)
  );
}

function getCourtWinner(trick: { seatIndex: number; card: PlayingCardData }[], trumpSuit: SuitSymbol): number {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    const curTrump = cur.card.suit === trumpSuit;
    const bestTrump = best.card.suit === trumpSuit;
    if (curTrump && !bestTrump) {
      best = cur;
    } else if (curTrump && bestTrump) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    } else if (!bestTrump && cur.card.suit === leadSuit && best.card.suit === leadSuit) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    }
  }
  return best.seatIndex;
}

function getLegalCourtCards(
  hand: PlayingCardData[],
  trick: { seatIndex: number; card: PlayingCardData }[]
): PlayingCardData[] {
  if (trick.length === 0) return hand;
  const leadSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  return sameSuit.length > 0 ? sameSuit : hand;
}

export const CourtPieceGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMultiplayer = Boolean(multiplayer);
  const mySeat = multiplayer?.mySeatIndex ?? 0;
  const partnerSeat = (mySeat + 2) % 4;
  const eastSeat = (mySeat + 1) % 4;
  const westSeat = (mySeat + 3) % 4;
  const myTeamIdx = mySeat % 2 === 0 ? 0 : 1;

  // Two-stage Court Piece deal: 5 cards shown during trump_pick, remaining 8 cards added once Trump (Rang) is picked
  const [hands, setHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [reserveHands, setReserveHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [trumpSuit, setTrumpSuit] = useState<SuitSymbol>('♠');
  const [teamTricks, setTeamTricks] = useState<[number, number]>([0, 0]);
  const [seatTricks, setSeatTricks] = useState<number[]>([0, 0, 0, 0]);
  const [streakTeam, setStreakTeam] = useState<number | null>(null);
  const [streakCount, setStreakCount] = useState(0);
  const [currentTrick, setCurrentTrick] = useState<{ seatIndex: number; card: PlayingCardData }[]>([]);
  const [trickNumber, setTrickNumber] = useState(1);
  const [turnSeat, setTurnSeat] = useState(0);
  const [phase, setPhase] = useState<'trump_pick' | 'playing' | 'ended'>('trump_pick');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  useEffect(() => {
    botWinRateRef.current = clampBotWinRate(botWinRatePercent);
  }, [botWinRatePercent]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mpState = multiplayer?.room.gameState as
    | {
        phase?: 'trump_pick' | 'playing' | 'ended';
        hands?: PlayingCardData[][];
        reserveHands?: PlayingCardData[][];
        trumpSuit?: SuitSymbol;
        teamTricks?: [number, number];
        seatTricks?: number[];
        streakTeam?: number | null;
        streakCount?: number;
        currentTrick?: { seatIndex: number; card: PlayingCardData }[];
        trickNumber?: number;
        lastTrick?: { seatIndex: number; card: PlayingCardData }[];
        lastEvent?: string;
      }
    | undefined;
  const activeHands: PlayingCardData[][] = isMultiplayer ? mpState?.hands || [[], [], [], []] : hands;
  const activeTrump: SuitSymbol = isMultiplayer ? mpState?.trumpSuit || '♠' : trumpSuit;
  const activeTeamTricks: [number, number] = isMultiplayer ? mpState?.teamTricks || [0, 0] : teamTricks;
  const activeSeatTricks: number[] = isMultiplayer ? mpState?.seatTricks || [0, 0, 0, 0] : seatTricks;
  const activeStreakTeam: number | null = isMultiplayer ? mpState?.streakTeam ?? null : streakTeam;
  const activeStreakCount: number = isMultiplayer ? mpState?.streakCount ?? 0 : streakCount;
  const activeTrick: { seatIndex: number; card: PlayingCardData }[] = isMultiplayer ? mpState?.currentTrick || [] : currentTrick;
  const activeTrickNo: number = isMultiplayer ? mpState?.trickNumber ?? 1 : trickNumber;
  const activeTurn: number = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;
  const activePhase: 'trump_pick' | 'playing' | 'ended' = isMultiplayer
    ? multiplayer?.room.status === 'completed'
      ? 'ended'
      : mpState?.phase || 'trump_pick'
    : phase;

  const seatLabels = useMemo(() => {
    if (isMultiplayer && multiplayer) {
      return [0, 1, 2, 3].map((i) => multiplayer.room.seats[i]?.username || `Seat ${i + 1}`);
    }
    return isBn
      ? ['আপনি (সাউথ)', 'রাইভাল ইস্ট', 'পার্টনার (নর্থ)', 'রাইভাল ওয়েস্ট']
      : ['You (South)', 'Rival East', 'Partner (North)', 'Rival West'];
  }, [isBn, isMultiplayer, multiplayer]);

  const finishMatch = useCallback(
    (finalTeamTricks: [number, number], isKot: boolean) => {
      setPhase('ended');
      const us = finalTeamTricks[myTeamIdx];
      const opp = finalTeamTricks[myTeamIdx === 0 ? 1 : 0];
      const won = us >= 7 || us > opp;

      if (won) {
        soundFx.win();
        const mult = Number(((isKot ? 2.6 : 2.2) * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `${isKot ? 'রয়্যাল কোট (Kot) জয়! ' : 'পার্টনারশিপ জয়! '}আপনার টিম ${us}–${opp} জিতেছে · ৳${payout.toFixed(0)} (${mult}x)`
            : `${isKot ? 'Royal Kot Victory! ' : 'Partnership Victory! '}Your Team won ${us}–${opp} · ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({
          payout,
          score: us * 30 + (isKot ? 120 : 40),
          outcome: 'win'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `প্রতিপক্ষ টিম ${opp}–${us} হাত জিতেছে${isKot ? ' (Kot)' : ''}।`
            : `Opponents won ${opp}–${us} tricks${isKot ? ' (Kot)' : ''}.`
        );
        setSettling(true);
        void onFinishRound({
          payout: 0,
          score: us * 20,
          outcome: 'loss'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, myTeamIdx, onFinishRound, payoutScale, stake]
  );

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const evalHand = (hand: PlayingCardData[]) =>
      hand.reduce((acc, c) => acc + rankOrderHighAce(c.rank), 0);

    const dealtFull = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck());
      const cand = [0, 1, 2, 3].map((i) => deck.slice(i * 13, i * 13 + 13));
      const teamA = evalHand(cand[0]) + evalHand(cand[2]);
      const teamB = evalHand(cand[1]) + evalHand(cand[3]);
      return { deal: cand, userEdgeScore: teamA - teamB };
    });

    const firstFive = dealtFull.map((h) => sortHand(h.slice(0, 5)));
    const nextEight = dealtFull.map((h) => h.slice(5, 13));

    setHands(firstFive);
    setReserveHands(nextEight);
    setTrumpSuit('♠');
    setTeamTricks([0, 0]);
    setSeatTricks([0, 0, 0, 0]);
    setStreakTeam(null);
    setStreakCount(0);
    setCurrentTrick([]);
    setTrickNumber(1);
    setTurnSeat(0);
    setPhase('trump_pick');
    setStatusMsg(
      isBn
        ? 'প্রথম ৫টি তাস দেখে রং / ট্রাম্প (Trump) স্যুট নির্বাচন করুন!'
        : 'Inspect your first 5 cards and choose the Trump (Rang) suit!'
    );
  }, [isBn]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [isMultiplayer, startBotMatch]);

  // Bot Playing Loop
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat];
      if (!botHand || botHand.length === 0) return;

      const legal = getLegalCourtCards(botHand, currentTrick);
      const sortedHigh = [...legal].sort((a, b) => rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank));
      const sortedLow = [...sortedHigh].reverse();
      const partnerIdx = (turnSeat + 2) % 4;
      const curWinSeat = currentTrick.length > 0 ? getCourtWinner(currentTrick, trumpSuit) : -1;
      const partnerWinning = curWinSeat === partnerIdx;
      const isRival = turnSeat === 1 || turnSeat === 3;
      const winRate = botWinRateRef.current;

      let chosen: PlayingCardData;
      if (currentTrick.length === 0) {
        if (isRival && winRate <= 35) {
          chosen = sortedLow[0];
        } else {
          const nonTrumps = sortedHigh.filter((c) => c.suit !== trumpSuit);
          chosen = nonTrumps.length > 0 ? nonTrumps[0] : sortedHigh[0];
        }
      } else if (partnerWinning) {
        const nonTrumps = sortedLow.filter((c) => c.suit !== trumpSuit);
        chosen = nonTrumps.length > 0 ? nonTrumps[0] : sortedLow[0];
      } else {
        const winners = sortedLow.filter(
          (c) => getCourtWinner([...currentTrick, { seatIndex: turnSeat, card: c }], trumpSuit) === turnSeat
        );
        if (winners.length > 0 && !(isRival && winRate <= 30 && Math.random() < 0.45)) {
          chosen = winners[0];
        } else {
          const nonTrumps = sortedLow.filter((c) => c.suit !== trumpSuit);
          chosen = nonTrumps.length > 0 ? nonTrumps[0] : sortedLow[0];
        }
      }

      soundFx.card();
      const nextHands = hands.map((h, i) => (i === turnSeat ? h.filter((c) => c.id !== chosen.id) : h));
      const nextTrick = [...currentTrick, { seatIndex: turnSeat, card: chosen }];

      if (nextTrick.length === 4) {
        const winSeat = getCourtWinner(nextTrick, trumpSuit);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const nextTeamTricks: [number, number] = [
          teamTricks[0] + (winTeam === 0 ? 1 : 0),
          teamTricks[1] + (winTeam === 1 ? 1 : 0)
        ];
        const nextSeatTricks = seatTricks.map((v, i) => (i === winSeat ? v + 1 : v));
        const nextStreakCount = streakTeam === null || streakTeam === winTeam ? streakCount + 1 : 1;
        const nextStreakTeam = winTeam;
        const isFirstSevenKot = nextStreakCount === 7 && nextTeamTricks[winTeam] === 7 && nextTeamTricks[winTeam === 0 ? 1 : 0] === 0;

        setHands(nextHands);
        setTeamTricks(nextTeamTricks);
        setSeatTricks(nextSeatTricks);
        setStreakTeam(nextStreakTeam);
        setStreakCount(nextStreakCount);
        setCurrentTrick([]);

        if (nextTeamTricks[0] >= 7 || nextTeamTricks[1] >= 7 || trickNumber >= 13) {
          finishMatch(nextTeamTricks, isFirstSevenKot);
          return;
        }
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
        setStatusMsg(
          isBn
            ? `হাত #${trickNumber} জিতেছেন ${seatLabels[winSeat]}।`
            : `Trick #${trickNumber} won by ${seatLabels[winSeat]}.`
        );
      } else {
        setHands(nextHands);
        setCurrentTrick(nextTrick);
        setTurnSeat((turnSeat + 1) % 4);
      }
    }, 580);
    return () => window.clearTimeout(t);
  }, [currentTrick, finishMatch, hands, isBn, isMultiplayer, phase, seatLabels, seatTricks, streakCount, streakTeam, teamTricks, trickNumber, trumpSuit, turnSeat]);

  const handlePickTrump = async (suit: SuitSymbol) => {
    if (activePhase !== 'trump_pick' || activeTurn !== mySeat) return;
    soundFx.ding();

    if (isMultiplayer && multiplayer && mpState) {
      const reserveList = mpState.reserveHands || [[], [], [], []];
      const fullHands = (mpState.hands || [[], [], [], []]).map((h, idx) =>
        sortHand([...h, ...(reserveList[idx] || [])])
      );
      await multiplayer.onSyncMove(
        {
          ...mpState,
          hands: fullHands,
          reserveHands: [[], [], [], []],
          trumpSuit: suit,
          phase: 'playing',
          lastEvent: `Trump (Rang) locked: ${suit}`
        },
        mySeat
      );
      return;
    }

    const combined = hands.map((h, i) => sortHand([...h, ...(reserveHands[i] || [])]));
    setHands(combined);
    setReserveHands([[], [], [], []]);
    setTrumpSuit(suit);
    setPhase('playing');
    setTurnSeat(0);
    setStatusMsg(
      isBn
        ? `রং (Trump): ${suit} নির্ধারিত হয়েছে ও ১৩টি তাস ডিল সম্পন্ন!`
        : `Trump (Rang) set to ${suit} — all 13 cards dealt!`
    );
  };

  const handlePlayCard = async (card: PlayingCardData) => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return;
    const myHand = activeHands[mySeat] || [];
    const legal = getLegalCourtCards(myHand, activeTrick);
    if (!legal.some((c) => c.id === card.id)) return;

    soundFx.card();
    const nextHands = activeHands.map((h, i) => (i === mySeat ? h.filter((c) => c.id !== card.id) : h));
    const nextTrick = [...activeTrick, { seatIndex: mySeat, card }];

    if (isMultiplayer && multiplayer && mpState) {
      if (nextTrick.length === 4) {
        const winSeat = getCourtWinner(nextTrick, activeTrump);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const nextTeamTricks: [number, number] = [
          activeTeamTricks[0] + (winTeam === 0 ? 1 : 0),
          activeTeamTricks[1] + (winTeam === 1 ? 1 : 0)
        ];
        const nextSeatTricks = activeSeatTricks.map((v, i) => (i === winSeat ? v + 1 : v));
        const nextStreakCount = activeStreakTeam === null || activeStreakTeam === winTeam ? activeStreakCount + 1 : 1;
        const isFirstSevenKot = nextStreakCount === 7 && nextTeamTricks[winTeam] === 7 && nextTeamTricks[winTeam === 0 ? 1 : 0] === 0;

        if (nextTeamTricks[0] >= 7 || nextTeamTricks[1] >= 7 || activeTrickNo >= 13) {
          const winSeatFinal = nextTeamTricks[0] >= nextTeamTricks[1] ? 0 : 1;
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winSeatFinal,
            finalGameState: {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              teamTricks: nextTeamTricks,
              seatTricks: nextSeatTricks,
              streakTeam: winTeam,
              streakCount: nextStreakCount,
              lastEvent: `${isFirstSevenKot ? 'Royal Kot! ' : ''}Team A ${nextTeamTricks[0]} – Team B ${nextTeamTricks[1]}`
            },
            note: 'Court Piece (Rang) match complete'
          });
        } else {
          await multiplayer.onSyncMove(
            {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              trickNumber: activeTrickNo + 1,
              teamTricks: nextTeamTricks,
              seatTricks: nextSeatTricks,
              streakTeam: winTeam,
              streakCount: nextStreakCount,
              lastTrick: nextTrick,
              lastEvent: `Trick #${activeTrickNo} won by ${seatLabels[winSeat]}`
            },
            winSeat
          );
        }
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            hands: nextHands,
            currentTrick: nextTrick
          },
          (mySeat + 1) % 4
        );
      }
      return;
    }

    setHands(nextHands);
    if (nextTrick.length === 4) {
      const winSeat = getCourtWinner(nextTrick, trumpSuit);
      const winTeam = winSeat % 2 === 0 ? 0 : 1;
      const nextTeamTricks: [number, number] = [
        teamTricks[0] + (winTeam === 0 ? 1 : 0),
        teamTricks[1] + (winTeam === 1 ? 1 : 0)
      ];
      const nextSeatTricks = seatTricks.map((v, i) => (i === winSeat ? v + 1 : v));
      const nextStreakCount = streakTeam === null || streakTeam === winTeam ? streakCount + 1 : 1;
      const isFirstSevenKot = nextStreakCount === 7 && nextTeamTricks[winTeam] === 7 && nextTeamTricks[winTeam === 0 ? 1 : 0] === 0;

      setTeamTricks(nextTeamTricks);
      setSeatTricks(nextSeatTricks);
      setStreakTeam(winTeam);
      setStreakCount(nextStreakCount);
      setCurrentTrick([]);

      if (nextTeamTricks[0] >= 7 || nextTeamTricks[1] >= 7 || trickNumber >= 13) {
        finishMatch(nextTeamTricks, isFirstSevenKot);
      } else {
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
      }
    } else {
      setCurrentTrick(nextTrick);
      setTurnSeat((mySeat + 1) % 4);
    }
  };

  const myHand = activeHands[mySeat] || [];
  const legalIds = useMemo(() => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return new Set<string>();
    return new Set(getLegalCourtCards(myHand, activeTrick).map((c) => c.id));
  }, [activePhase, activeTrick, activeTurn, myHand, mySeat]);

  const myTricks = activeTeamTricks[myTeamIdx];
  const oppTricks = activeTeamTricks[myTeamIdx === 0 ? 1 : 0];
  const mult = Number((2.2 * payoutScale).toFixed(2));
  const kotMult = Number((2.6 * payoutScale).toFixed(2));
  const cardBySeat = (sIdx: number) => activeTrick.find((p) => p.seatIndex === sIdx)?.card;
  const kotWatch = activeStreakTeam === myTeamIdx && oppTricks === 0 && activeStreakCount >= 2;

  return (
    <CardTableSurface theme="emerald">
      {/* Top Partnership Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Crown className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'কোর্ট পিস / রং পার্টনারশিপ (২v২)' : 'Court Piece / Rang (2v2)'}
            </div>
            <div className="text-[11px] text-emerald-100/80">
              {isBn
                ? `প্রথম ৭ হাত জয়ে বিজয় (${mult}x) · একটানা ৭ হাতে কোট (${kotMult}x)`
                : `First to 7 tricks wins (${mult}x) · 7 straight = Kot (${kotMult}x)`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <CasinoPotBadge label={isBn ? `জয় (${mult}x)` : `Win (${mult}x)`} value={`৳${(stake * mult).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/45 text-emerald-200 font-bold flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            {isBn ? 'আমাদের:' : 'Us:'} {myTricks}/7
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-200 font-bold">
            {isBn ? 'প্রতিপক্ষ:' : 'Opp:'} {oppTricks}/7
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-black/45 border border-amber-300/45 text-amber-300 font-bold">
            {activePhase === 'trump_pick'
              ? isBn ? 'রং বাকি' : 'Pick Rang'
              : `${isBn ? 'রং' : 'Rang'}: ${activeTrump}`}
          </div>
        </div>
      </div>

      {/* 7-Trick Partnership Race Progress Bar */}
      <div className="grid grid-cols-2 gap-3 mb-3 px-3 py-2 rounded-2xl bg-black/25 border border-white/10">
        <div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-200 mb-1">
            <span className="flex items-center gap-1">
              {isBn ? 'আপনার টিম (সাউথ+নর্থ)' : 'Your Team (S+N)'}
              {kotWatch && (
                <span className="inline-flex items-center gap-0.5 text-amber-300 font-bold">
                  <Flame className="w-3 h-3" /> Kot {activeStreakCount}/7
                </span>
              )}
            </span>
            <span className="font-mono tabular-nums">{myTricks}/7</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
              style={{ width: `${Math.min(100, (myTricks / 7) * 100)}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-rose-200 mb-1">
            <span>{isBn ? 'প্রতিপক্ষ টিম (ইস্ট+ওয়েস্ট)' : 'Rival Team (E+W)'}</span>
            <span className="font-mono tabular-nums">{oppTricks}/7</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-300"
              style={{ width: `${Math.min(100, (oppTricks / 7) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="max-w-[230px] mx-auto">
          <TableSeatPod
            name={seatLabels[partnerSeat]}
            subtitle={isBn ? `জয়: ${activeSeatTricks[partnerSeat]} হাত` : `Won: ${activeSeatTricks[partnerSeat]} tricks`}
            isPartner
            isTurn={activeTurn === partnerSeat && activePhase !== 'ended'}
            isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[partnerSeat]?.isBot)}
            turnLabel={isBn ? 'চাল' : 'TURN'}
            cardsCount={activeHands[partnerSeat]?.length ?? 0}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[westSeat]}
              subtitle={isBn ? `জয়: ${activeSeatTricks[westSeat]} হাত` : `Won: ${activeSeatTricks[westSeat]} tricks`}
              isTurn={activeTurn === westSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[westSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[westSeat]?.length ?? 0}
            />
          </div>

          <div className="sm:col-span-6 p-4 rounded-3xl bg-black/30 border border-amber-300/25 min-h-[175px] flex flex-col items-center justify-center gap-2.5">
            {activePhase === 'trump_pick' ? (
              <div className="text-center space-y-3">
                <div className="text-xs font-bold text-amber-200">
                  {activeTurn === mySeat
                    ? isBn
                      ? 'প্রথম ৫ তাস দেখে রং (Trump) স্যুট নির্ধারণ করুন:'
                      : 'Choose the Trump (Rang) suit from your first 5 cards:'
                    : isBn
                      ? `${seatLabels[activeTurn]} রং নির্বাচন করছেন...`
                      : `${seatLabels[activeTurn]} is choosing Trump suit...`}
                </div>
                {activeTurn === mySeat && (
                  <div className="flex justify-center gap-2.5">
                    {(['♠', '♥', '♦', '♣'] as SuitSymbol[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void handlePickTrump(s)}
                        className="w-12 h-12 rounded-xl bg-white text-2xl font-bold shadow-lg hover:scale-105 transition-transform cursor-pointer"
                        style={{ color: s === '♥' || s === '♦' ? '#dc2626' : '#0f172a' }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full space-y-2">
                <div className="text-[11px] font-mono text-center text-emerald-200/85 tabular-nums">
                  {isBn ? `হাত #${activeTrickNo} · রং: ${activeTrump}` : `Trick #${activeTrickNo} · Trump: ${activeTrump}`}
                </div>
                <div className="grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center max-w-[230px] mx-auto min-h-[120px]">
                  <div className="col-start-2 row-start-1">
                    {cardBySeat(partnerSeat) ? <PlayingCard card={cardBySeat(partnerSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-1 row-start-2">
                    {cardBySeat(westSeat) ? <PlayingCard card={cardBySeat(westSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-2 row-start-2 text-lg font-bold text-amber-300">
                    {activeTrump}
                  </div>
                  <div className="col-start-3 row-start-2">
                    {cardBySeat(eastSeat) ? <PlayingCard card={cardBySeat(eastSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-2 row-start-3">
                    {cardBySeat(mySeat) ? <PlayingCard card={cardBySeat(mySeat)} size="xs" highlighted /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[eastSeat]}
              subtitle={isBn ? `জয়: ${activeSeatTricks[eastSeat]} হাত` : `Won: ${activeSeatTricks[eastSeat]} tricks`}
              isTurn={activeTurn === eastSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[eastSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[eastSeat]?.length ?? 0}
            />
          </div>
        </div>

        <ActionGuideBanner
          isMyTurn={activeTurn === mySeat && activePhase !== 'ended'}
          text={
            activePhase === 'trump_pick' && activeTurn === mySeat
              ? isBn
                ? 'শক্তিশালী স্যুটটি দেখে উপরের ৪টি বাটন থেকে রং বেছে নিন'
                : 'Pick your strongest suit above as Trump to deal remaining 8 cards'
              : activePhase === 'playing' && activeTurn === mySeat
                ? activeTrick.length === 0
                  ? isBn ? 'আপনার লিড — যেকোনো কার্ড দিয়ে হাত শুরু করুন' : 'Your lead — tap any card to start'
                  : isBn
                    ? `হাইলাইট করা কার্ড থেকে খেলুন (${activeTrick[0].card.suit} ফলো বা রং কাটুন)`
                    : `Tap a highlighted card (follow ${activeTrick[0].card.suit} or cut)`
                : statusMsg || (isBn ? 'খেলা চলছে...' : 'Match in progress...')
          }
        />

        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 pt-2 border-t border-white/15">
          {myHand.map((card, idx) => {
            const isLegal = activePhase === 'playing' && activeTurn === mySeat && legalIds.has(card.id);
            return (
              <PlayingCard
                key={`${card.id || idx}_${card.rank}_${card.suit}`}
                card={card}
                size="sm"
                disabled={activePhase !== 'playing' || activeTurn !== mySeat || !isLegal}
                highlighted={isLegal}
                onClick={() => void handlePlayCard(card)}
              />
            );
          })}
        </div>

        {!isMultiplayer && phase === 'ended' && stake === 0 && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              disabled={settling}
              onClick={startBotMatch}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'নতুন ফ্রি কোর্ট পিস রাউন্ড' : 'Play Free Court Piece Hand'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
