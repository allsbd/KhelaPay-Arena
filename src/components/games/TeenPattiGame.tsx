import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import {
  Eye,
  EyeOff,
  Coins,
  Sparkles,
  ShieldX,
  Swords,
  RotateCcw,
  HelpCircle,
  Trophy,
  Check,
  X,
  Lock,
  AlertCircle,
  Wallet
} from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  compareThreeCardHands,
  createStandardDeck,
  evaluateThreeCardHand,
  PlayingCard,
  PlayingCardData,
  shuffleCardList,
  TableSeatPod
} from './PlayingCard';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onDeductBet?: (amount: number, label: string) => Promise<void>;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
    totalStaked?: number;
  }) => Promise<void>;
}

interface PendingSideShow {
  fromSeat: number;
  targetSeat: number;
  cost: number;
}

const MAX_STAKE = 8; // 1x -> 2x -> 4x -> 8x Blind (2x -> 4x -> 8x -> 16x Seen Chaal)

export const TeenPattiGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 3,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onDeductBet,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMultiplayer = Boolean(multiplayer);
  const isRealCashBot = !isMultiplayer && stake > 0;
  const unitValue = isRealCashBot ? stake : 1;
  const mySeat = multiplayer ? multiplayer.mySeatIndex : 0;
  const playerCount = isMultiplayer
    ? multiplayer!.room.seats.length
    : Math.max(2, Math.min(4, botPlayerCount));
  const potLimit = playerCount * 32;

  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [hands, setHands] = useState<PlayingCardData[][]>([]);
  const [seenSeats, setSeenSeats] = useState<boolean[]>([]);
  const [packedSeats, setPackedSeats] = useState<boolean[]>([]);
  const [potUnits, setPotUnits] = useState<number>(0);
  const [myCommittedUnits, setMyCommittedUnits] = useState<number>(1);
  const [currentStake, setCurrentStake] = useState<number>(1);
  const [roundsPlayed, setRoundsPlayed] = useState<number>(0);
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [lastMoverSeat, setLastMoverSeat] = useState<number | null>(null);
  const [winnerSeat, setWinnerSeat] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [seatActionTag, setSeatActionTag] = useState<Record<number, string>>({});
  const [showRanksModal, setShowRanksModal] = useState<boolean>(false);
  const [sideShowNotification, setSideShowNotification] = useState<string | null>(null);
  const [pendingSideShow, setPendingSideShow] = useState<PendingSideShow | null>(null);
  const [isProcessingBet, setIsProcessingBet] = useState<boolean>(false);
  const [betError, setBetError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  botWinRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const formatAmt = useCallback(
    (units: number) => {
      if (isRealCashBot) {
        const val = Number((units * stake).toFixed(2));
        return `৳${Number.isInteger(val) ? val : val.toFixed(2)}`;
      }
      return `${units} ${isBn ? 'চিপ' : 'Chips'}`;
    },
    [isBn, isRealCashBot, stake]
  );

  const formatTagAmt = useCallback(
    (units: number) => {
      if (isRealCashBot) {
        const val = Number((units * stake).toFixed(2));
        return `৳${Number.isInteger(val) ? val : val.toFixed(0)}`;
      }
      return `${units}`;
    },
    [isRealCashBot, stake]
  );

  const mpState = multiplayer?.room.gameState as
    | {
        hands?: PlayingCardData[][];
        seenSeats?: boolean[];
        packedSeats?: boolean[];
        potUnits?: number;
        currentStake?: number;
        currentBetUnit?: number;
        potLimit?: number;
        roundsPlayed?: number;
        lastMoverSeat?: number | null;
        pendingSideShow?: PendingSideShow | null;
        lastEvent?: string;
      }
    | undefined;

  const activeHands = isMultiplayer ? mpState?.hands || [] : hands;
  const activeSeen = isMultiplayer ? mpState?.seenSeats || [] : seenSeats;
  const activePacked = isMultiplayer ? mpState?.packedSeats || [] : packedSeats;
  const activePotUnits = isMultiplayer ? mpState?.potUnits ?? playerCount : potUnits;
  const activeStake = isMultiplayer
    ? mpState?.currentStake ??
      (mpState?.currentBetUnit && mpState.currentBetUnit >= 2
        ? Math.max(1, Math.round(mpState.currentBetUnit / 2))
        : 1)
    : currentStake;
  const activePotLimit = isMultiplayer ? mpState?.potLimit ?? potLimit : potLimit;
  const activeRounds = isMultiplayer ? mpState?.roundsPlayed ?? 0 : roundsPlayed;
  const activeTurn = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;
  const activeLastMover = isMultiplayer ? mpState?.lastMoverSeat ?? null : lastMoverSeat;
  const activePendingSideShow = isMultiplayer ? mpState?.pendingSideShow ?? null : pendingSideShow;

  const isRevealed = Boolean(activeSeen[mySeat]) || phase === 'ended';
  const myCards = activeHands[mySeat] || [];
  const myEval = myCards.length === 3 ? evaluateThreeCardHand(myCards) : null;

  const remainingActiveIndices = useMemo(() => {
    return Array.from({ length: playerCount }, (_, i) => i).filter((i) => !activePacked[i]);
  }, [playerCount, activePacked]);

  const remainingActiveCount = remainingActiveIndices.length;

  const findNextActiveSeat = useCallback(
    (from: number, packed: boolean[]) => {
      for (let step = 1; step <= playerCount; step++) {
        const idx = (from + step) % playerCount;
        if (!packed[idx]) return idx;
      }
      return from;
    },
    [playerCount]
  );

  const findPreviousActiveSeat = useCallback(
    (current: number, packed: boolean[]) => {
      for (let step = 1; step <= playerCount; step++) {
        const idx = (current - step + playerCount) % playerCount;
        if (!packed[idx] && idx !== current) return idx;
      }
      return null;
    },
    [playerCount]
  );

  // Deduct real Taka from wallet on every Blind / Chaal / Raise / SideShow / Show press
  const commitPlayerBet = useCallback(
    async (costUnits: number, actionLabel: string): Promise<number | null> => {
      const nextCommitted = myCommittedUnits + costUnits;
      if (!isRealCashBot || !onDeductBet) {
        setMyCommittedUnits(nextCommitted);
        return nextCommitted;
      }

      const costTaka = Number((costUnits * stake).toFixed(2));
      if (typeof userBalance === 'number' && userBalance < costTaka) {
        soundFx.lose();
        setBetError(
          isBn
            ? `পর্যাপ্ত ব্যালেন্স নেই! প্রয়োজন ৳${costTaka}, আপনার ওয়ালেটে আছে ৳${userBalance.toFixed(2)}।`
            : `Insufficient wallet balance! Need ৳${costTaka}, available ৳${userBalance.toFixed(2)}.`
        );
        return null;
      }

      setIsProcessingBet(true);
      setBetError(null);
      try {
        await onDeductBet(costTaka, actionLabel);
        if (!mountedRef.current) return null;
        setMyCommittedUnits(nextCommitted);
        return nextCommitted;
      } catch (err) {
        if (mountedRef.current) {
          setBetError(
            err instanceof Error
              ? err.message
              : isBn
                ? 'বাজি কাটা সম্ভব হয়নি।'
                : 'Could not deduct bet from wallet.'
          );
        }
        return null;
      } finally {
        if (mountedRef.current) {
          setIsProcessingBet(false);
        }
      }
    },
    [isBn, isRealCashBot, myCommittedUnits, onDeductBet, stake, userBalance]
  );

  const settleLastStandingWinner = useCallback(
    async (survivorSeat: number, totalPotUnits: number, committedUnitsOverride?: number) => {
      if (isMultiplayer && multiplayer) {
        await multiplayer.onCompleteRoom({
          winnerSeatIndex: survivorSeat,
          finalGameState: {
            ...mpState,
            packedSeats: Array.from({ length: playerCount }, (_, i) => i !== survivorSeat),
            potUnits: totalPotUnits,
            pendingSideShow: null,
            lastEvent: `${multiplayer.room.seats[survivorSeat]?.displayName || 'Player'} won (all packed)`
          },
          note: 'Teen Patti Last Standing'
        });
        return;
      }

      setWinnerSeat(survivorSeat);
      setPendingSideShow(null);
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');

      const finalCommittedUnits = committedUnitsOverride ?? myCommittedUnits;
      const totalStakedTaka = isRealCashBot ? Number((finalCommittedUnits * stake).toFixed(2)) : 0;
      const isMe = survivorSeat === 0;
      const payout = isMe && isRealCashBot ? Number((totalPotUnits * stake * payoutScale).toFixed(2)) : 0;

      if (isMe) {
        soundFx.win();
        setStatusMsg(
          isBn
            ? `সব প্রতিপক্ষ প্যাক করায় আপনি পুরো টেবিল পট জিতেছেন${isRealCashBot ? `: ৳${payout.toFixed(2)}` : ''}!`
            : `All opponents packed! You won the full table pot${isRealCashBot ? `: ৳${payout.toFixed(2)}` : ''}!`
        );
        await onFinishRound({
          payout,
          score: (myEval?.tier || 1) * 80 + totalPotUnits * 15,
          outcome: 'win',
          totalStaked: totalStakedTaka
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `বট #${survivorSeat} জিতেছে (বাকি সবাই প্যাকড)।`
            : `Bot #${survivorSeat} won the pot (all others packed).`
        );
        await onFinishRound({
          payout: 0,
          score: 15,
          outcome: 'loss',
          totalStaked: totalStakedTaka
        });
      }
    },
    [
      isBn,
      isMultiplayer,
      isRealCashBot,
      mpState,
      multiplayer,
      myCommittedUnits,
      myEval?.tier,
      onFinishRound,
      payoutScale,
      playerCount,
      stake
    ]
  );

  // Authentic Showdown resolution:
  // If `callerSeat !== null` and two hands tie, the CALLER loses (opponent wins).
  // If `callerSeat === null` (forced Pot-Limit showdown) and top hands tie, it's a draw.
  const resolveShowdown = useCallback(
    async (
      currentHands: PlayingCardData[][],
      finalPacked: boolean[],
      totalPotUnits: number,
      callerSeat: number | null = null,
      forcedByPotLimit = false,
      committedUnitsOverride?: number
    ) => {
      const contenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !finalPacked[i]);
      let bestSeats: number[] = contenders.length > 0 ? [contenders[0]] : [0];
      for (let i = 1; i < contenders.length; i++) {
        const s = contenders[i];
        const cmp = compareThreeCardHands(
          evaluateThreeCardHand(currentHands[s] || []),
          evaluateThreeCardHand(currentHands[bestSeats[0]] || [])
        );
        if (cmp > 0) {
          bestSeats = [s];
        } else if (cmp === 0) {
          bestSeats.push(s);
        }
      }

      let isTieDraw = false;
      let bestSeat = bestSeats[0];

      if (bestSeats.length > 1) {
        if (callerSeat !== null && !forcedByPotLimit && contenders.length === 2) {
          bestSeat = bestSeats.find((s) => s !== callerSeat) ?? bestSeats[0];
        } else {
          isTieDraw = true;
        }
      }

      if (isMultiplayer && multiplayer) {
        await multiplayer.onCompleteRoom({
          winnerSeatIndex: bestSeat,
          finalGameState: {
            ...mpState,
            seenSeats: Array(playerCount).fill(true),
            packedSeats: finalPacked,
            potUnits: totalPotUnits,
            pendingSideShow: null,
            lastEvent: isTieDraw
              ? 'Pot-Limit Showdown Tied!'
              : `Showdown won by ${multiplayer.room.seats[bestSeat]?.displayName || 'Player'}`
          },
          note: forcedByPotLimit ? 'Teen Patti Pot-Limit Showdown' : 'Teen Patti Showdown'
        });
        return;
      }

      setPendingSideShow(null);
      setWinnerSeat(isTieDraw ? null : bestSeat);
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');

      const finalCommittedUnits = committedUnitsOverride ?? myCommittedUnits;
      const totalStakedTaka = isRealCashBot ? Number((finalCommittedUnits * stake).toFixed(2)) : 0;
      const bestEval = evaluateThreeCardHand(currentHands[bestSeat] || []);
      const mineEval = currentHands[0]?.length === 3 ? evaluateThreeCardHand(currentHands[0]) : null;

      if (isTieDraw && bestSeats.includes(0)) {
        soundFx.card();
        const refund = totalStakedTaka;
        setStatusMsg(
          isBn
            ? `পট-লিমিট শোডাউনে হাত সমান (${bestEval.labelBn})! আপনার বাজি ফেরত দেওয়া হয়েছে।`
            : `Pot-Limit Showdown tied with ${bestEval.labelEn}! Your committed bets were refunded.`
        );
        await onFinishRound({
          payout: refund,
          score: (mineEval?.tier || 1) * 60 + totalPotUnits * 10,
          outcome: 'draw',
          totalStaked: totalStakedTaka
        });
        return;
      }

      if (bestSeat === 0) {
        soundFx.win();
        const payout = isRealCashBot ? Number((totalPotUnits * stake * payoutScale).toFixed(2)) : 0;
        const tieNoteBn = bestSeats.length > 1 ? ' (প্রতিপক্ষ শো ডেকে সমান হওয়ায় আপনি জিতেছেন!)' : '';
        const tieNoteEn = bestSeats.length > 1 ? ' (tie on rival Show call!)' : '';
        setStatusMsg(
          isBn
            ? `শোডাউন বিজয়! আপনি ${bestEval.labelBn} নিয়ে পুরো পট জিতেছেন${tieNoteBn}${
                isRealCashBot ? `: ৳${payout.toFixed(2)}` : ''
              }`
            : `Showdown Winner! You won with ${bestEval.labelEn}${tieNoteEn}${
                isRealCashBot ? `: ৳${payout.toFixed(2)}` : ''
              }`
        );
        await onFinishRound({
          payout,
          score: bestEval.tier * 120 + totalPotUnits * 20,
          outcome: 'win',
          totalStaked: totalStakedTaka
        });
      } else {
        soundFx.lose();
        const tieLostBn =
          bestSeats.length > 1 && callerSeat === 0
            ? ' (হাত সমান হওয়ায় শো কলকারী হিসেবে আপনি হেরেছেন)'
            : '';
        const tieLostEn =
          bestSeats.length > 1 && callerSeat === 0 ? ' (exact tie — Show caller loses)' : '';
        setStatusMsg(
          isBn
            ? `বট #${bestSeat} (${bestEval.labelBn}) শোডাউনে জিতেছে${tieLostBn}।`
            : `Bot #${bestSeat} won showdown with ${bestEval.labelEn}${tieLostEn}.`
        );
        await onFinishRound({
          payout: 0,
          score: (mineEval?.tier || 1) * 35,
          outcome: 'loss',
          totalStaked: totalStakedTaka
        });
      }
    },
    [
      isBn,
      isMultiplayer,
      isRealCashBot,
      mpState,
      multiplayer,
      myCommittedUnits,
      onFinishRound,
      payoutScale,
      playerCount,
      stake
    ]
  );

  // Initialize fresh round with Boot collection
  const startBotMatch = useCallback(() => {
    soundFx.card();
    const scoreThreeCardHand = (cards: PlayingCardData[]) => {
      const ev = evaluateThreeCardHand(cards);
      return (
        ev.tier * 100000 +
        (ev.tiebreakers[0] || 0) * 400 +
        (ev.tiebreakers[1] || 0) * 20 +
        (ev.tiebreakers[2] || 0)
      );
    };
    const dealt = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck(true, 'tp'));
      const candidate: PlayingCardData[][] = [];
      for (let i = 0; i < playerCount; i++) {
        candidate.push(deck.slice(i * 3, i * 3 + 3));
      }
      const userScore = scoreThreeCardHand(candidate[0]);
      let bestBotScore = -Infinity;
      for (let i = 1; i < candidate.length; i++) {
        const s = scoreThreeCardHand(candidate[i]);
        if (s > bestBotScore) bestBotScore = s;
      }
      return { deal: candidate, userEdgeScore: userScore - bestBotScore };
    });
    setHands(dealt);
    setSeenSeats(Array(playerCount).fill(false));
    setPackedSeats(Array(playerCount).fill(false));
    setPotUnits(playerCount);
    setMyCommittedUnits(1);
    setCurrentStake(1);
    setRoundsPlayed(0);
    setWinnerSeat(null);
    setTurnSeat(0);
    setLastMoverSeat(null);
    setSeatActionTag({});
    setSideShowNotification(null);
    setPendingSideShow(null);
    setBetError(null);
    setIsProcessingBet(false);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? `বুট (${formatAmt(1)}/জন) জমা হয়েছে! মোট পট: ${formatAmt(playerCount)}। না দেখে খেললে ${formatAmt(1)}, দেখলে ডাবল (${formatAmt(2)}) কাটবে।`
        : `Boot (${formatAmt(1)}/seat) collected! Pot: ${formatAmt(playerCount)}. Blind costs ${formatAmt(1)}; Seen costs double (${formatAmt(2)}).`
    );
  }, [formatAmt, isBn, playerCount]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [botPlayerCount, isMultiplayer, startBotMatch]);

  // Authentic Bot Decision Engine
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0 || pendingSideShow) return;

    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (packedSeats[turnSeat]) {
        setTurnSeat(findNextActiveSeat(turnSeat, packedSeats));
        return;
      }

      const activeContenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !packedSeats[i]);
      if (activeContenders.length <= 1) {
        void settleLastStandingWinner(activeContenders[0] ?? 0, potUnits);
        return;
      }

      const isBotSeen = Boolean(seenSeats[turnSeat]);
      const botHand = hands[turnSeat] || [];
      const botEval = evaluateThreeCardHand(botHand);

      // 1. Blind vs Seeing Cards
      const nextSeen = [...seenSeats];
      if (!isBotSeen) {
        const stayBlindChance = roundsPlayed === 0 ? 0.6 : roundsPlayed === 1 ? 0.35 : 0.1;
        if (Math.random() > stayBlindChance) {
          nextSeen[turnSeat] = true;
        }
      }

      const effectiveSeen = Boolean(nextSeen[turnSeat]);
      const prevSeat = findPreviousActiveSeat(turnSeat, packedSeats);
      const canBotSideShow =
        effectiveSeen &&
        activeContenders.length > 2 &&
        lastMoverSeat !== null &&
        prevSeat !== null &&
        Boolean(nextSeen[prevSeat]);

      const otherSeat = activeContenders.find((s) => s !== turnSeat);
      const isOtherSeen = otherSeat !== undefined ? Boolean(nextSeen[otherSeat]) : false;
      const canBotShow = activeContenders.length === 2 && (!effectiveSeen || isOtherSeen);

      let decision: 'pack' | 'chaal' | 'raise' | 'show' | 'sideshow' = 'chaal';
      const winRate = botWinRateRef.current;

      if (effectiveSeen) {
        if (botEval.tier >= 5) {
          decision = currentStake < MAX_STAKE && Math.random() < (winRate >= 75 ? 0.3 : 0.55) ? 'raise' : 'chaal';
        } else if (botEval.tier >= 3) {
          if (winRate >= 85 && currentStake >= 4 && Math.random() < 0.25) {
            decision = 'pack';
          } else {
            decision = currentStake < MAX_STAKE && Math.random() < (winRate >= 70 ? 0.15 : 0.3) ? 'raise' : 'chaal';
          }
        } else if (botEval.tier === 2) {
          const isHighPair = botEval.tiebreakers[0] >= 9;
          const packProb = winRate >= 70 ? 0.68 : winRate <= 30 ? 0.25 : 0.5;
          if (!isHighPair && currentStake >= (winRate >= 75 ? 2 : 4) && Math.random() < packProb) {
            decision = 'pack';
          } else if (canBotSideShow && Math.random() < 0.25) {
            decision = 'sideshow';
          } else {
            decision = 'chaal';
          }
        } else {
          const isAceHigh = botEval.tiebreakers[0] >= 13;
          const basePackHigh = winRate >= 70 ? 0.92 : winRate <= 25 ? 0.45 : 0.85;
          const basePackLow = winRate >= 70 ? 0.8 : winRate <= 25 ? 0.35 : 0.65;
          if (!isAceHigh && (roundsPlayed >= 1 || currentStake >= 2)) {
            decision = Math.random() < basePackHigh ? 'pack' : 'chaal';
          } else if (Math.random() < basePackLow) {
            decision = 'pack';
          } else {
            decision = 'chaal';
          }
        }
      } else {
        decision = currentStake < MAX_STAKE && Math.random() < (winRate <= 30 ? 0.35 : 0.2) ? 'raise' : 'chaal';
      }

      if (canBotShow && decision !== 'pack' && roundsPlayed >= 2 && Math.random() < 0.45) {
        decision = 'show';
      }

      const nextPacked = [...packedSeats];

      if (decision === 'pack') {
        nextPacked[turnSeat] = true;
        setSeenSeats(nextSeen);
        setPackedSeats(nextPacked);
        setSeatActionTag((prev) => ({ ...prev, [turnSeat]: isBn ? 'প্যাক' : 'Packed' }));
        const remaining = nextPacked.filter((p) => !p).length;
        if (remaining <= 1) {
          const survivor = Array.from({ length: playerCount }, (_, i) => i).find((i) => !nextPacked[i]) ?? 0;
          void settleLastStandingWinner(survivor, potUnits);
          return;
        }
        const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
        if (nextTurn <= turnSeat) setRoundsPlayed((r) => r + 1);
        setTurnSeat(nextTurn);
        setLastMoverSeat(turnSeat);
        setStatusMsg(isBn ? `বট #${turnSeat} প্যাক (ফোল্ড) করেছে।` : `Bot #${turnSeat} packed.`);
        return;
      }

      if (decision === 'show' && canBotShow) {
        soundFx.chip();
        const showUnits = effectiveSeen ? currentStake * 2 : currentStake;
        const finalPot = potUnits + showUnits;
        setPotUnits(finalPot);
        setSeenSeats(nextSeen);
        setStatusMsg(isBn ? `বট #${turnSeat} শোডাউন ডেকেছে (+${formatAmt(showUnits)})!` : `Bot #${turnSeat} called Show (+${formatAmt(showUnits)})!`);
        void resolveShowdown(hands, nextPacked, finalPot, turnSeat, false);
        return;
      }

      if (decision === 'sideshow' && canBotSideShow && prevSeat !== null) {
        soundFx.chip();
        const costUnits = currentStake * 2;
        const nextPot = potUnits + costUnits;
        setSeenSeats(nextSeen);
        setPotUnits(nextPot);
        setLastMoverSeat(turnSeat);

        if (nextPot >= potLimit) {
          setStatusMsg(
            isBn
              ? `পট লিমিট (${formatAmt(potLimit)}) পূর্ণ — অটো শোডাউন!`
              : `Pot Limit (${formatAmt(potLimit)}) reached — Showdown!`
          );
          void resolveShowdown(hands, nextPacked, nextPot, null, true);
          return;
        }

        if (prevSeat === 0) {
          setPendingSideShow({ fromSeat: turnSeat, targetSeat: 0, cost: costUnits });
          setStatusMsg(
            isBn
              ? `বট #${turnSeat} (${formatAmt(costUnits)} চাল দিয়ে) আপনার সাথে সাইড শো চেয়েছে!`
              : `Bot #${turnSeat} bet ${formatAmt(costUnits)} and requested a Side Show with you!`
          );
          return;
        }

        const targetEval = evaluateThreeCardHand(hands[prevSeat] || []);
        const botAccepts = targetEval.tier >= 2 || Math.random() < 0.72;
        if (!botAccepts) {
          const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
          if (nextTurn <= turnSeat) setRoundsPlayed((r) => r + 1);
          setTurnSeat(nextTurn);
          const msg = isBn
            ? `বট #${turnSeat} সাইড শো চেয়েছিল, কিন্তু বট #${prevSeat} প্রত্যাখ্যান করেছে।`
            : `Bot #${turnSeat} requested Side Show, but Bot #${prevSeat} refused.`;
          setSideShowNotification(msg);
          setStatusMsg(msg);
          return;
        }

        const cmp = compareThreeCardHands(botEval, targetEval);
        if (cmp > 0) {
          nextPacked[prevSeat] = true;
          setPackedSeats(nextPacked);
          setSeatActionTag((prev) => ({ ...prev, [prevSeat]: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
          const msg = isBn
            ? `সাইড শোতে বট #${turnSeat} জিতেছে! বট #${prevSeat} প্যাক হয়েছে।`
            : `Bot #${turnSeat} won Side Show against Bot #${prevSeat} (who packed).`;
          setSideShowNotification(msg);
          setStatusMsg(msg);
        } else {
          nextPacked[turnSeat] = true;
          setPackedSeats(nextPacked);
          setSeatActionTag((prev) => ({ ...prev, [turnSeat]: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
          const msg = isBn
            ? `সাইড শোতে বট #${prevSeat} জিতেছে! বট #${turnSeat} প্যাক হয়েছে।`
            : `Bot #${prevSeat} held Side Show! Bot #${turnSeat} packed.`;
          setSideShowNotification(msg);
          setStatusMsg(msg);
        }

        const survivors = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);
        if (survivors.length <= 1) {
          void settleLastStandingWinner(survivors[0] ?? 0, nextPot);
          return;
        }
        const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
        if (nextTurn <= turnSeat) setRoundsPlayed((r) => r + 1);
        setTurnSeat(nextTurn);
        return;
      }

      // Execute Bot Chaal / Blind / Raise
      soundFx.chip();
      const isRaise = decision === 'raise' && currentStake < MAX_STAKE;
      const costUnits = effectiveSeen
        ? isRaise
          ? currentStake * 4
          : currentStake * 2
        : isRaise
          ? currentStake * 2
          : currentStake;

      const newStake = isRaise ? Math.min(MAX_STAKE, currentStake * 2) : currentStake;
      const nextPot = potUnits + costUnits;

      setSeenSeats(nextSeen);
      setPotUnits(nextPot);
      setCurrentStake(newStake);
      setSeatActionTag((prev) => ({
        ...prev,
        [turnSeat]: isRaise
          ? isBn
            ? `রেইজ (+${formatTagAmt(costUnits)})`
            : `Raise (+${formatTagAmt(costUnits)})`
          : effectiveSeen
            ? isBn
              ? `চাল (+${formatTagAmt(costUnits)})`
              : `Chaal (+${formatTagAmt(costUnits)})`
            : isBn
              ? `ব্লাইন্ড (+${formatTagAmt(costUnits)})`
              : `Blind (+${formatTagAmt(costUnits)})`
      }));
      setLastMoverSeat(turnSeat);

      if (nextPot >= potLimit) {
        setStatusMsg(
          isBn
            ? `পট লিমিট (${formatAmt(potLimit)}) পূর্ণ — অটো শোডাউন!`
            : `Pot Limit (${formatAmt(potLimit)}) reached — Showdown!`
        );
        void resolveShowdown(hands, nextPacked, nextPot, null, true);
        return;
      }

      const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
      if (nextTurn <= turnSeat) setRoundsPlayed((r) => r + 1);
      setTurnSeat(nextTurn);

      setStatusMsg(
        isRaise
          ? isBn
            ? `বট #${turnSeat} বাজি ডাবল করেছে (+${formatAmt(costUnits)})! পট: ${formatAmt(nextPot)}।`
            : `Bot #${turnSeat} raised (+${formatAmt(costUnits)})! Pot: ${formatAmt(nextPot)}.`
          : isBn
            ? `বট #${turnSeat} ${effectiveSeen ? 'চাল' : 'ব্লাইন্ড'} দিয়েছে (+${formatAmt(costUnits)})। পট: ${formatAmt(nextPot)}।`
            : `Bot #${turnSeat} played ${effectiveSeen ? 'Chaal' : 'Blind'} (+${formatAmt(costUnits)}). Pot: ${formatAmt(nextPot)}.`
      );
    }, 780);

    return () => window.clearTimeout(timer);
  }, [
    currentStake,
    findNextActiveSeat,
    findPreviousActiveSeat,
    formatAmt,
    formatTagAmt,
    hands,
    isBn,
    isMultiplayer,
    lastMoverSeat,
    packedSeats,
    pendingSideShow,
    phase,
    playerCount,
    potLimit,
    potUnits,
    resolveShowdown,
    roundsPlayed,
    seenSeats,
    settleLastStandingWinner,
    turnSeat
  ]);

  // 1-Tap "See Cards"
  const handleSeeCards = async () => {
    if (activeSeen[mySeat] || activePacked[mySeat] || isProcessingBet) return;
    if (!isMultiplayer && phase !== 'playing') return;
    soundFx.card();
    const nextSeen = activeSeen.map((v, i) => (i === mySeat ? true : v));
    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          seenSeats: nextSeen,
          lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} saw cards`
        },
        activeTurn
      );
    } else {
      setSeenSeats(nextSeen);
      setStatusMsg(
        isBn
          ? `আপনি কার্ড দেখেছেন (Seen)! এখন প্রতি চালে ডাবল (${formatAmt(activeStake * 2)}) কাটবে।`
          : `Cards revealed! Every Seen Chaal now costs double (${formatAmt(activeStake * 2)}).`
      );
    }
  };

  // Human Player Blind / Chaal / Raise
  const handleBetAction = async (raise: boolean) => {
    if (activeTurn !== mySeat || activePacked[mySeat] || activePendingSideShow || isProcessingBet) return;
    if (!isMultiplayer && phase !== 'playing') return;
    if (raise && activeStake >= MAX_STAKE) return;

    const isPlayerSeen = Boolean(activeSeen[mySeat]);
    const costUnits = isPlayerSeen
      ? raise
        ? activeStake * 4
        : activeStake * 2
      : raise
        ? activeStake * 2
        : activeStake;

    const actionLabel = isPlayerSeen
      ? raise
        ? 'Seen Raise (4x)'
        : 'Seen Chaal (2x)'
      : raise
        ? 'Blind Raise (2x)'
        : 'Blind Bet (1x)';

    const nextCommitted = await commitPlayerBet(costUnits, actionLabel);
    if (nextCommitted === null) return;

    soundFx.chip();
    const nextStake = raise ? Math.min(MAX_STAKE, activeStake * 2) : activeStake;
    const nextPot = activePotUnits + costUnits;
    const nextTurn = findNextActiveSeat(mySeat, activePacked);
    const nextRounds = activeRounds + (nextTurn <= mySeat ? 1 : 0);

    if (nextPot >= activePotLimit) {
      if (!isMultiplayer) {
        setPotUnits(nextPot);
        setCurrentStake(nextStake);
        setStatusMsg(
          isBn
            ? `পট লিমিট (${formatAmt(activePotLimit)}) পূর্ণ — অটো শোডাউন!`
            : `Pot Limit reached — Forced Showdown!`
        );
      }
      await resolveShowdown(activeHands, activePacked, nextPot, null, true, nextCommitted);
      return;
    }

    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          potUnits: nextPot,
          currentStake: nextStake,
          currentBetUnit: nextStake * 2,
          roundsPlayed: nextRounds,
          lastMoverSeat: mySeat,
          lastEvent: `${isPlayerSeen ? (raise ? 'Raise' : 'Chaal') : raise ? 'Blind Raise' : 'Blind'} +${costUnits}`
        },
        nextTurn
      );
    } else {
      setPotUnits(nextPot);
      setCurrentStake(nextStake);
      setSeatActionTag((prev) => ({
        ...prev,
        [mySeat]: raise
          ? isBn
            ? `রেইজ (+${formatTagAmt(costUnits)})`
            : `Raise (+${formatTagAmt(costUnits)})`
          : isPlayerSeen
            ? isBn
              ? `চাল (+${formatTagAmt(costUnits)})`
              : `Chaal (+${formatTagAmt(costUnits)})`
            : isBn
              ? `ব্লাইন্ড (+${formatTagAmt(costUnits)})`
              : `Blind (+${formatTagAmt(costUnits)})`
      }));
      setLastMoverSeat(mySeat);
      setTurnSeat(nextTurn);
      setRoundsPlayed(nextRounds);
      setStatusMsg(
        isBn
          ? `আপনি ${isPlayerSeen ? (raise ? 'রেইজ' : 'চাল') : raise ? 'ব্লাইন্ড রেইজ' : 'ব্লাইন্ড'} দিয়েছেন (${formatAmt(costUnits)} কাটা হয়েছে)।`
          : `You bet ${formatAmt(costUnits)} (${isPlayerSeen ? (raise ? 'Raise' : 'Chaal') : 'Blind'}).`
      );
    }
  };

  // Human Player Pack / Fold
  const handlePack = async () => {
    if (activeTurn !== mySeat || activePacked[mySeat] || activePendingSideShow || isProcessingBet) return;
    if (!isMultiplayer && phase !== 'playing') return;
    soundFx.lose();
    const nextPacked = activePacked.map((v, i) => (i === mySeat ? true : v));
    const remainingContenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);

    if (isMultiplayer && multiplayer) {
      if (remainingContenders.length <= 1) {
        const survivor = remainingContenders[0] ?? 0;
        await settleLastStandingWinner(survivor, activePotUnits);
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            packedSeats: nextPacked,
            lastMoverSeat: mySeat,
            lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} packed`
          },
          findNextActiveSeat(mySeat, nextPacked)
        );
      }
      return;
    }

    setPackedSeats(nextPacked);
    setSeatActionTag((prev) => ({ ...prev, [mySeat]: isBn ? 'প্যাক' : 'Packed' }));

    if (remainingContenders.length <= 1) {
      const survivor = remainingContenders[0] ?? 1;
      void settleLastStandingWinner(survivor, potUnits);
    } else {
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');
      setStatusMsg(isBn ? 'আপনি প্যাক (Fold) করেছেন। রাউন্ড সমাপ্ত।' : 'You packed. Round ended.');
      const totalStakedTaka = isRealCashBot ? Number((myCommittedUnits * stake).toFixed(2)) : 0;
      await onFinishRound({
        payout: 0,
        score: 10,
        outcome: 'loss',
        totalStaked: totalStakedTaka
      });
    }
  };

  // Authentic Show rule check
  const otherRemainingSeat = useMemo(() => {
    if (remainingActiveCount !== 2) return null;
    return remainingActiveIndices.find((i) => i !== mySeat) ?? null;
  }, [mySeat, remainingActiveCount, remainingActiveIndices]);

  const isOtherRemainingSeen = otherRemainingSeat !== null ? Boolean(activeSeen[otherRemainingSeat]) : false;
  const isSeen = Boolean(activeSeen[mySeat]);
  const showBlockedByBlindOpponent = remainingActiveCount === 2 && isSeen && !isOtherRemainingSeen;
  const canCallShow = remainingActiveCount === 2 && (!isSeen || isOtherRemainingSeen);

  // Authentic Showdown
  const handleShow = async () => {
    if (activeTurn !== mySeat || activePacked[mySeat] || activePendingSideShow || isProcessingBet) return;
    if (!isMultiplayer && phase !== 'playing') return;
    if (!canCallShow) return;

    const showUnits = isSeen ? activeStake * 2 : activeStake;
    const nextCommitted = await commitPlayerBet(showUnits, isSeen ? 'Seen Show' : 'Blind Show');
    if (nextCommitted === null) return;

    soundFx.chip();
    const finalPot = activePotUnits + showUnits;

    if (!isMultiplayer) {
      setPotUnits(finalPot);
      setStatusMsg(isBn ? 'শোডাউন শুরু হয়েছে!' : 'Showdown called!');
    }
    await resolveShowdown(activeHands, activePacked, finalPot, mySeat, false, nextCommitted);
  };

  // Authentic Side Show availability
  const prevActiveSeat = useMemo(() => {
    return findPreviousActiveSeat(mySeat, activePacked);
  }, [activePacked, findPreviousActiveSeat, mySeat]);

  const canRequestSideShow = useMemo(() => {
    if (!isMultiplayer && phase !== 'playing') return false;
    if (activeTurn !== mySeat || activePacked[mySeat] || activePendingSideShow) return false;
    if (remainingActiveCount <= 2) return false;
    if (activeLastMover === null) return false;
    if (!activeSeen[mySeat]) return false;
    if (prevActiveSeat === null) return false;
    return Boolean(activeSeen[prevActiveSeat]);
  }, [
    activeLastMover,
    activePacked,
    activePendingSideShow,
    activeSeen,
    activeTurn,
    isMultiplayer,
    mySeat,
    phase,
    prevActiveSeat,
    remainingActiveCount
  ]);

  const handleRequestSideShow = async () => {
    if (!canRequestSideShow || prevActiveSeat === null || isProcessingBet) return;
    const costUnits = activeStake * 2;
    const nextCommitted = await commitPlayerBet(costUnits, 'Side Show Chaal');
    if (nextCommitted === null) return;

    soundFx.chip();
    const nextPot = activePotUnits + costUnits;

    if (nextPot >= activePotLimit) {
      if (!isMultiplayer) setPotUnits(nextPot);
      await resolveShowdown(activeHands, activePacked, nextPot, null, true, nextCommitted);
      return;
    }

    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          potUnits: nextPot,
          lastMoverSeat: mySeat,
          pendingSideShow: { fromSeat: mySeat, targetSeat: prevActiveSeat, cost: costUnits },
          lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} requested Side Show with ${
            multiplayer.room.seats[prevActiveSeat]?.displayName || `Seat ${prevActiveSeat + 1}`
          }`
        },
        prevActiveSeat
      );
      return;
    }

    setPotUnits(nextPot);
    setLastMoverSeat(mySeat);
    const myEvalRes = evaluateThreeCardHand(activeHands[mySeat] || []);
    const prevEvalRes = evaluateThreeCardHand(activeHands[prevActiveSeat] || []);
    const botAccepts = prevEvalRes.tier >= 2 || Math.random() < 0.72;

    if (!botAccepts) {
      const msg = isBn
        ? `বট #${prevActiveSeat} আপনার সাইড শো অনুরোধ প্রত্যাখ্যান (Refuse) করেছে! খেলা চলবে।`
        : `Bot #${prevActiveSeat} refused your Side Show request! Betting continues.`;
      setSideShowNotification(msg);
      setStatusMsg(msg);
      const nextTurn = findNextActiveSeat(mySeat, activePacked);
      if (nextTurn <= mySeat) setRoundsPlayed((r) => r + 1);
      setTurnSeat(nextTurn);
      return;
    }

    const cmp = compareThreeCardHands(myEvalRes, prevEvalRes);
    const nextPacked = [...activePacked];

    if (cmp > 0) {
      nextPacked[prevActiveSeat] = true;
      setPackedSeats(nextPacked);
      setSeatActionTag((prev) => ({ ...prev, [prevSeatTagKey(prevActiveSeat)]: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
      soundFx.win();
      const msg = isBn
        ? `সাইড শো জয়! আপনার হাত (${myEvalRes.labelBn}) বট #${prevActiveSeat}-এর চেয়ে বড় — বট #${prevActiveSeat} প্যাক!`
        : `Sideshow Won! Your ${myEvalRes.labelEn} beat Bot #${prevActiveSeat}. Bot #${prevActiveSeat} packed!`;
      setStatusMsg(msg);
      setSideShowNotification(msg);

      const contenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);
      if (contenders.length <= 1) {
        void settleLastStandingWinner(contenders[0] ?? mySeat, nextPot, nextCommitted);
        return;
      }

      const nextTurn = findNextActiveSeat(mySeat, nextPacked);
      if (nextTurn <= mySeat) setRoundsPlayed((r) => r + 1);
      setTurnSeat(nextTurn);
    } else {
      nextPacked[mySeat] = true;
      setPackedSeats(nextPacked);
      setSeatActionTag((prev) => ({ ...prev, [mySeat]: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
      soundFx.lose();
      const tieMsgBn = cmp === 0 ? ' (সমান হাত হওয়ায় অনুরোধকারী প্যাক হয়)' : '';
      const tieMsgEn = cmp === 0 ? ' (tie — requester packs)' : '';
      const msg = isBn
        ? `সাইড শোতে বট #${prevActiveSeat} (${prevEvalRes.labelBn}) জিতেছে${tieMsgBn}! আপনি প্যাক হয়েছেন।`
        : `Sideshow Lost! Bot #${prevActiveSeat} held ${prevEvalRes.labelEn}${tieMsgEn}. You packed.`;
      setStatusMsg(msg);
      setSideShowNotification(msg);
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');
      const totalStakedTaka = isRealCashBot ? Number((nextCommitted * stake).toFixed(2)) : 0;
      await onFinishRound({
        payout: 0,
        score: myEvalRes.tier * 25,
        outcome: 'loss',
        totalStaked: totalStakedTaka
      });
    }
  };

  function prevSeatTagKey(seat: number): number {
    return seat;
  }

  const handleRespondSideShow = async (accept: boolean) => {
    const req = activePendingSideShow;
    if (!req || req.targetSeat !== mySeat) return;

    if (isMultiplayer && multiplayer) {
      if (!accept) {
        const nextTurn = findNextActiveSeat(req.fromSeat, activePacked);
        const nextRounds = activeRounds + (nextTurn <= req.fromSeat ? 1 : 0);
        await multiplayer.onSyncMove(
          {
            ...mpState,
            pendingSideShow: null,
            roundsPlayed: nextRounds,
            lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} refused Side Show`
          },
          nextTurn
        );
        return;
      }

      const fromEval = evaluateThreeCardHand(activeHands[req.fromSeat] || []);
      const targetEval = evaluateThreeCardHand(activeHands[req.targetSeat] || []);
      const cmp = compareThreeCardHands(fromEval, targetEval);
      const loserSeat = cmp > 0 ? req.targetSeat : req.fromSeat;
      const nextPacked = activePacked.map((v, i) => (i === loserSeat ? true : v));
      const contenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);

      if (contenders.length <= 1) {
        await settleLastStandingWinner(contenders[0] ?? 0, activePotUnits);
        return;
      }

      const nextTurn = findNextActiveSeat(req.fromSeat, nextPacked);
      const nextRounds = activeRounds + (nextTurn <= req.fromSeat ? 1 : 0);
      await multiplayer.onSyncMove(
        {
          ...mpState,
          packedSeats: nextPacked,
          pendingSideShow: null,
          roundsPlayed: nextRounds,
          lastEvent: `Side Show: ${multiplayer.room.seats[loserSeat]?.displayName || `Seat ${loserSeat + 1}`} packed`
        },
        nextTurn
      );
      return;
    }

    setPendingSideShow(null);
    if (!accept) {
      soundFx.click();
      const nextTurn = findNextActiveSeat(req.fromSeat, activePacked);
      if (nextTurn <= req.fromSeat) setRoundsPlayed((r) => r + 1);
      setTurnSeat(nextTurn);
      const msg = isBn
        ? `আপনি বট #${req.fromSeat}-এর সাইড শো অনুরোধ প্রত্যাখ্যান করেছেন।`
        : `You refused Bot #${req.fromSeat}'s Side Show request.`;
      setSideShowNotification(msg);
      setStatusMsg(msg);
      return;
    }

    const fromEval = evaluateThreeCardHand(hands[req.fromSeat] || []);
    const myEvalRes = evaluateThreeCardHand(hands[0] || []);
    const cmp = compareThreeCardHands(fromEval, myEvalRes);
    const nextPacked = [...packedSeats];

    if (cmp > 0) {
      nextPacked[0] = true;
      setPackedSeats(nextPacked);
      setSeatActionTag((prev) => ({ ...prev, 0: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
      soundFx.lose();
      const msg = isBn
        ? `সাইড শোতে বট #${req.fromSeat} (${fromEval.labelBn}) জিতেছে! আপনি প্যাক হয়েছেন।`
        : `Sideshow Lost! Bot #${req.fromSeat} held ${fromEval.labelEn}. You packed.`;
      setSideShowNotification(msg);
      setStatusMsg(msg);
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');
      const totalStakedTaka = isRealCashBot ? Number((myCommittedUnits * stake).toFixed(2)) : 0;
      await onFinishRound({
        payout: 0,
        score: myEvalRes.tier * 25,
        outcome: 'loss',
        totalStaked: totalStakedTaka
      });
    } else {
      nextPacked[req.fromSeat] = true;
      setPackedSeats(nextPacked);
      setSeatActionTag((prev) => ({ ...prev, [req.fromSeat]: isBn ? 'সাইড শো হার' : 'Sideshow Loss' }));
      soundFx.win();
      const msg = isBn
        ? `সাইড শো জয়! আপনার হাত (${myEvalRes.labelBn}) বট #${req.fromSeat}-কে হারিয়েছে — বট #${req.fromSeat} প্যাক!`
        : `Sideshow Won! Your ${myEvalRes.labelEn} held against Bot #${req.fromSeat} — Bot #${req.fromSeat} packed!`;
      setSideShowNotification(msg);
      setStatusMsg(msg);

      const contenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);
      if (contenders.length <= 1) {
        void settleLastStandingWinner(contenders[0] ?? 0, potUnits);
        return;
      }

      const nextTurn = findNextActiveSeat(req.fromSeat, nextPacked);
      if (nextTurn <= req.fromSeat) setRoundsPlayed((r) => r + 1);
      setTurnSeat(nextTurn);
    }
  };

  // Table opponents layout
  const opponents = Array.from({ length: playerCount }, (_, idx) => idx).filter((idx) => idx !== mySeat);
  const topSeat = opponents.length === 1 ? opponents[0] : opponents[1] ?? opponents[0];
  const leftSeat = opponents.length >= 2 ? opponents[0] : undefined;
  const rightSeat = opponents.length >= 3 ? opponents[2] : undefined;

  const renderOpponentPod = (idx: number) => {
    const seatName = isMultiplayer
      ? multiplayer?.room.seats[idx]?.displayName || `Seat ${idx + 1}`
      : `${isBn ? 'বট' : 'Bot'} #${idx}`;
    const isPacked = Boolean(activePacked[idx]);
    const isWinner = winnerSeat === idx;
    const isTurn = activeTurn === idx && (isMultiplayer || phase === 'playing');
    const evalBot = activeHands[idx]?.length === 3 ? evaluateThreeCardHand(activeHands[idx]) : null;
    const seenLabel = activeSeen[idx] ? (isBn ? 'সীন' : 'Seen') : isBn ? 'ব্লাইন্ড' : 'Blind';

    const sub =
      phase === 'ended' && evalBot
        ? isBn
          ? evalBot.labelBn
          : evalBot.labelEn
        : isPacked
          ? isBn
            ? 'প্যাকড'
            : 'Packed'
          : seatActionTag[idx]
            ? `${seenLabel} · ${seatActionTag[idx]}`
            : activeSeen[idx]
              ? isBn
                ? 'সীন (Seen)'
                : 'Seen'
              : isBn
                ? 'ব্লাইন্ড (Blind)'
                : 'Blind';

    return (
      <TableSeatPod
        key={idx}
        name={seatName}
        subtitle={sub}
        isTurn={isTurn}
        isWinner={isWinner}
        isPacked={isPacked}
        isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[idx]?.isBot)}
        turnLabel={isBn ? 'চাল' : 'TURN'}
        cardsCount={3}
        revealedCards={phase === 'ended' ? activeHands[idx] : undefined}
      />
    );
  };

  const isMyTurn =
    (isMultiplayer || phase === 'playing') &&
    activeTurn === mySeat &&
    !activePacked[mySeat] &&
    !activePendingSideShow;
  const isIncomingSideShowForMe =
    Boolean(activePendingSideShow) && activePendingSideShow?.targetSeat === mySeat && !activePacked[mySeat];

  const chaalUnits = isSeen ? activeStake * 2 : activeStake;
  const raiseUnits = isSeen ? activeStake * 4 : activeStake * 2;
  const showUnits = isSeen ? activeStake * 2 : activeStake;

  const chaalCostTaka = Number((chaalUnits * unitValue).toFixed(2));
  const raiseCostTaka = Number((raiseUnits * unitValue).toFixed(2));
  const showCostTaka = Number((showUnits * unitValue).toFixed(2));
  const sideShowCostTaka = Number((activeStake * 2 * unitValue).toFixed(2));

  const canAffordChaal = !isRealCashBot || typeof userBalance !== 'number' || userBalance >= chaalCostTaka;
  const canAffordRaise = !isRealCashBot || typeof userBalance !== 'number' || userBalance >= raiseCostTaka;
  const canAffordShow = !isRealCashBot || typeof userBalance !== 'number' || userBalance >= showCostTaka;
  const canAffordSideShow = !isRealCashBot || typeof userBalance !== 'number' || userBalance >= sideShowCostTaka;

  return (
    <CardTableSurface theme="crimson">
      {/* Table Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 shadow-sm">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight flex items-center gap-2">
              <span>{isBn ? 'তিন পাত্তি ক্লাসিক টেবিল' : 'Teen Patti Classic Table'}</span>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setShowRanksModal((v) => !v);
                }}
                className="px-2 py-0.5 rounded-full bg-black/40 hover:bg-black/60 border border-amber-300/40 text-[10px] font-mono text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3 h-3" />
                <span>{isBn ? 'নিয়ম ও র‍্যাংক' : 'Rules & Ranks'}</span>
              </button>
            </div>
            <div className="text-[11px] text-amber-200/80 font-mono">
              {isBn
                ? `বুট: ${formatAmt(1)} · ব্লাইন্ড: ${formatAmt(activeStake)} · সীন চাল (২x): ${formatAmt(activeStake * 2)}`
                : `Boot: ${formatAmt(1)} · Blind: ${formatAmt(activeStake)} · Seen Chaal (2x): ${formatAmt(activeStake * 2)}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CasinoPotBadge label={isBn ? 'টেবিল পট' : 'Table Pot'} value={formatAmt(activePotUnits)} />
          {isRealCashBot && (
            <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs font-mono tabular-nums">
              {isBn ? 'আপনার খরচ:' : 'Your Bet:'}{' '}
              <span className="text-amber-300 font-bold">{formatAmt(myCommittedUnits)}</span>
            </div>
          )}
          {typeof userBalance === 'number' && (
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/50 text-xs font-mono tabular-nums flex items-center gap-1.5 shadow-xs">
              <Wallet className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="text-emerald-100/90">{isBn ? 'ব্যালেন্স:' : 'Balance:'}</span>
              <span className="text-emerald-300 font-bold">৳{userBalance.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Hand Ranking & Authentic Rules Modal */}
      {showRanksModal && (
        <div className="p-3.5 mb-4 rounded-2xl bg-black/75 border border-amber-300/40 backdrop-blur-sm space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
            <div className="font-display font-bold text-amber-300 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>
                {isBn ? 'তিন পাত্তির আসল হাতের ক্রম ও নিয়ম:' : 'Authentic Teen Patti Hand Ranking & Rules:'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRanksModal(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">{isBn ? '১. ট্রেইল (Trio):' : '1. Trail (Set):'}</span>{' '}
              AAA &gt; KKK &gt; 222
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">
                {isBn ? '২. পাক্কি রান (Pure Seq):' : '2. Pure Sequence:'}
              </span>{' '}
              AKQ &gt; A23 &gt; KQJ &gt; 432
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">
                {isBn ? '৩. কাচ্চি রান (Seq):' : '3. Sequence (Run):'}
              </span>{' '}
              AKQ &gt; A23 &gt; KQJ &gt; 432
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">
                {isBn ? '৪. কালার / রঙ (Flush):' : '4. Color (Flush):'}
              </span>{' '}
              {isBn ? 'একই স্যুটের ৩টি কার্ড' : '3 cards of same suit'}
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">{isBn ? '৫. পেয়ার (Pair):' : '5. Pair:'}</span> AAK &gt;
              223
            </div>
            <div className="p-2 rounded-lg bg-white/5 border border-white/10">
              <span className="text-amber-300 font-bold">{isBn ? '৬. হাই কার্ড:' : '6. High Card:'}</span> AKJ &gt;
              532
            </div>
          </div>
          <div className="text-[11px] text-amber-100/85 leading-relaxed border-t border-white/10 pt-2">
            {isBn
              ? 'আসল নিয়ম: (১) না দেখে প্রতি Blind চাপে ১x এবং দেখে (Seen) প্রতি Chaal চাপে দ্বিগুণ (২x) টাকা ওয়ালেট থেকে কাটে। (২) মাত্র ২ জন বাকি থাকলে Show ডাকা যায়—তবে সীন খেলোয়াড় ব্লাইন্ড খেলোয়াড়ের বিরুদ্ধে Show ডাকতে পারবে না। (৩) সাইড শোতে পূর্ববর্তী সীন খেলোয়াড় Accept বা Refuse করতে পারে। (৪) Show বা সাইড শোতে হাত সমান হলে অনুরোধকারী হারে।'
              : 'Authentic Rules: (1) Blind costs 1x per turn and Seen Chaal costs double (2x) per turn, deducted directly into the pot. (2) Show is allowed only at 2 players, and a Seen player cannot call Show against a Blind player. (3) Side Show lets the previous Seen player Accept or Refuse. (4) On an exact tie in Show/Side Show, the requester loses.'}
          </div>
        </div>
      )}

      {/* Bet / Balance Error Banner */}
      {betError && (
        <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-rose-950/85 border border-rose-400/50 text-xs text-rose-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{betError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBetError(null)}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Side Show Notification Banner */}
      {sideShowNotification && (
        <div className="mb-3 px-3.5 py-2 rounded-xl bg-purple-950/70 border border-purple-300/40 text-xs text-purple-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-purple-300 shrink-0" />
            <span>{sideShowNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setSideShowNotification(null)}
            className="text-purple-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Incoming Side Show Prompt for Human Player */}
      {isIncomingSideShowForMe && activePendingSideShow && (
        <div className="mb-4 p-3.5 rounded-2xl bg-purple-900/60 border-2 border-purple-300/60 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-white">
            <Swords className="w-5 h-5 text-amber-300 shrink-0" />
            <span>
              {isBn
                ? `${
                    isMultiplayer
                      ? multiplayer?.room.seats[activePendingSideShow.fromSeat]?.displayName ||
                        `Player #${activePendingSideShow.fromSeat + 1}`
                      : `বট #${activePendingSideShow.fromSeat}`
                  } আপনার সাথে সাইড শো করতে চায়! (গ্রহণ করলে কম শক্তির কার্ডধারী প্যাক হবে)`
                : `${
                    isMultiplayer
                      ? multiplayer?.room.seats[activePendingSideShow.fromSeat]?.displayName ||
                        `Player #${activePendingSideShow.fromSeat + 1}`
                      : `Bot #${activePendingSideShow.fromSeat}`
                  } requested a Side Show with you!`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRespondSideShow(true)}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isBn ? 'গ্রহণ করুন (Accept)' : 'Accept'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRespondSideShow(false)}
              className="min-h-[40px] px-4 rounded-xl bg-rose-900 hover:bg-rose-800 border border-rose-300/40 text-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{isBn ? 'প্রত্যাখ্যান (Refuse)' : 'Refuse'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Stadium-Oval Table */}
      <div className="space-y-4">
        {topSeat !== undefined && <div className="max-w-[220px] mx-auto">{renderOpponentPod(topSeat)}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-3">
            {leftSeat !== undefined && leftSeat !== topSeat ? renderOpponentPod(leftSeat) : null}
          </div>

          {/* Center Felt Pot */}
          <div className="sm:col-span-6 py-4 px-4 rounded-3xl bg-black/40 border border-amber-300/30 flex flex-col items-center justify-center text-center gap-2 shadow-inner">
            <div className="relative">
              <div className="min-w-16 h-16 px-3 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-950 font-mono font-black text-sm sm:text-base flex items-center justify-center shadow-[0_8px_20px_rgba(245,158,11,0.5)] border-2 border-dashed border-amber-100 tabular-nums">
                {isRealCashBot ? `৳${Number((activePotUnits * stake).toFixed(0))}` : activePotUnits}
              </div>
              <div className="absolute -top-1 -right-2 px-1.5 py-0.5 rounded-full bg-rose-600 text-[9px] font-bold text-white uppercase tracking-wider">
                Pot
              </div>
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
              {isBn ? `লাইভ টেবিল পট: ${formatAmt(activePotUnits)}` : `Live Pot: ${formatAmt(activePotUnits)}`}
            </div>
            <div className="text-xs text-white/90 font-medium px-2 max-w-sm">
              {isMultiplayer
                ? mpState?.lastEvent ||
                  (isMyTurn ? (isBn ? 'আপনার চাল' : 'Your Turn') : isBn ? 'অপেক্ষা করুন...' : 'Waiting...')
                : statusMsg}
            </div>
            {remainingActiveCount === 2 && phase === 'playing' && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-mono font-bold">
                {showBlockedByBlindOpponent
                  ? isBn
                    ? 'প্রতিপক্ষ Blind — Show লক করা আছে'
                    : 'Opponent Blind — Show locked'
                  : isBn
                    ? '★ শোডাউন প্রস্তুত (মাত্র ২ জন বাকি)!'
                    : '★ Showdown Ready (2 left)!'}
              </span>
            )}
          </div>

          <div className="sm:col-span-3">{rightSeat !== undefined ? renderOpponentPod(rightSeat) : null}</div>
        </div>

        {/* Player Seat at Bottom */}
        {myCards.length === 3 && (
          <div className="pt-3 border-t border-white/15 space-y-3">
            <ActionGuideBanner
              isMyTurn={isMyTurn || isIncomingSideShowForMe}
              text={
                isIncomingSideShowForMe
                  ? isBn
                    ? 'সাইড শো অনুরোধ এসেছে — উপরে Accept অথবা Refuse বেছে নিন!'
                    : 'Side Show requested — Accept or Refuse above!'
                  : isMyTurn
                    ? !isSeen
                      ? isBn
                        ? `আপনার চাল: না দেখে Blind (${formatAmt(chaalUnits)}) চাপুন অথবা কার্ড দেখলে ডাবল (${formatAmt(activeStake * 2)}) কাটবে।`
                        : `Your turn: Play Blind (${formatAmt(chaalUnits)}) or See cards (double cost: ${formatAmt(activeStake * 2)}).`
                      : isBn
                        ? remainingActiveCount === 2
                          ? showBlockedByBlindOpponent
                            ? `আপনার চাল (${formatAmt(chaalUnits)}): প্রতিপক্ষ এখনো Blind থাকায় Show ডাকতে পারবেন না — চাল বা রেইজ দিন।`
                            : `আপনার চাল (${formatAmt(chaalUnits)}): চাল দিন, রেইজ করুন অথবা Show ডাকুন!`
                          : canRequestSideShow
                            ? `আপনার চাল (${formatAmt(chaalUnits)}): চাল দিন, রেইজ করুন অথবা সাইড শো ডাকুন!`
                            : `আপনার চাল (${formatAmt(chaalUnits)}): চাল দিন বা রেইজ করুন।`
                        : showBlockedByBlindOpponent
                          ? `Your turn (${formatAmt(chaalUnits)}): Opponent is Blind — Seen player cannot call Show.`
                          : `Your turn (${formatAmt(chaalUnits)}): Chaal, Raise, or Sideshow/Show.`
                    : phase === 'ended'
                      ? statusMsg
                      : isBn
                        ? 'অন্যান্য খেলোয়াড়রা চাল দিচ্ছে...'
                        : 'Opponents are playing...'
              }
              rightSlot={
                isRevealed && myEval ? (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold text-xs shadow">
                    {isBn ? myEval.labelBn : myEval.labelEn}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-black/50 text-amber-200 border border-amber-300/30 font-semibold text-xs">
                    {isBn ? 'ব্লাইন্ড (অদেখা)' : 'Blind (Unseen)'}
                  </span>
                )
              }
            />

            {/* 3 Live Cards */}
            <div className="flex justify-center -space-x-2 py-1">
              {myCards.map((c, idx) => (
                <PlayingCard
                  key={idx}
                  card={c}
                  hidden={!isRevealed}
                  size="lg"
                  backTheme="crimson"
                  highlighted={winnerSeat === mySeat}
                  onClick={
                    !activeSeen[mySeat] && !activePacked[mySeat] && (isMultiplayer || phase === 'playing')
                      ? handleSeeCards
                      : undefined
                  }
                />
              ))}
            </div>

            {/* Authentic Action Controls */}
            {(isMultiplayer || phase === 'playing') && !activePacked[mySeat] && (
              <div className="space-y-2">
                {isRealCashBot && isMyTurn && !canAffordChaal && (
                  <div className="text-center text-xs text-amber-200 font-semibold">
                    {isBn
                      ? `চাল দিতে ${formatAmt(chaalUnits)} প্রয়োজন (ব্যালেন্স কম) — প্যাক করুন।`
                      : `Need ${formatAmt(chaalUnits)} to bet (low balance) — please Pack.`}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {/* 1. See Cards (if Blind) */}
                  {!isSeen && (
                    <button
                      type="button"
                      disabled={isProcessingBet}
                      onClick={handleSeeCards}
                      className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-95 disabled:opacity-40 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-md cursor-pointer transition-all"
                    >
                      <Eye className="w-4 h-4" />
                      <span>
                        {isBn
                          ? `কার্ড দেখুন (চাল ${formatAmt(activeStake * 2)})`
                          : `See (Chaal ${formatAmt(activeStake * 2)})`}
                      </span>
                    </button>
                  )}

                  {/* 2. Blind Bet or Seen Chaal (2x) */}
                  <button
                    type="button"
                    disabled={!isMyTurn || isProcessingBet || !canAffordChaal}
                    onClick={() => handleBetAction(false)}
                    className="min-h-[44px] px-5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 hover:brightness-110 active:scale-95 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer transition-all border-b-2 border-emerald-700"
                  >
                    {isSeen ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    <span>
                      {isProcessingBet
                        ? isBn
                          ? 'কাটা হচ্ছে...'
                          : 'Betting...'
                        : isSeen
                          ? isBn
                            ? `চাল (${formatAmt(chaalUnits)})`
                            : `Chaal (${formatAmt(chaalUnits)})`
                          : isBn
                            ? `ব্লাইন্ড (${formatAmt(chaalUnits)})`
                            : `Blind (${formatAmt(chaalUnits)})`}
                    </span>
                  </button>

                  {/* 3. Raise (Double current stake) */}
                  <button
                    type="button"
                    disabled={!isMyTurn || isProcessingBet || activeStake >= MAX_STAKE || !canAffordRaise}
                    onClick={() => handleBetAction(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:brightness-110 active:scale-95 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer transition-all border-b-2 border-amber-700"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {activeStake >= MAX_STAKE
                        ? isBn
                          ? 'সর্বোচ্চ বাজি'
                          : 'Max Bet'
                        : isBn
                          ? `রেইজ (${formatAmt(raiseUnits)})`
                          : `Raise (${formatAmt(raiseUnits)})`}
                    </span>
                  </button>

                  {/* 4. Side Show */}
                  {canRequestSideShow && (
                    <button
                      type="button"
                      disabled={!isMyTurn || isProcessingBet || !canAffordSideShow}
                      onClick={handleRequestSideShow}
                      className="min-h-[44px] px-4 rounded-xl bg-gradient-to-b from-purple-500 to-purple-600 hover:brightness-110 active:scale-95 disabled:opacity-40 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-md cursor-pointer transition-all border-b-2 border-purple-800"
                    >
                      <Swords className="w-4 h-4" />
                      <span>
                        {isBn ? `সাইড শো (${formatAmt(activeStake * 2)})` : `Side Show (${formatAmt(activeStake * 2)})`}
                      </span>
                    </button>
                  )}

                  {/* 5. Showdown */}
                  {remainingActiveCount === 2 ? (
                    canCallShow ? (
                      <button
                        type="button"
                        disabled={!isMyTurn || isProcessingBet || !canAffordShow}
                        onClick={handleShow}
                        className="min-h-[44px] px-5 rounded-xl bg-gradient-to-b from-white to-amber-100 hover:bg-amber-200 active:scale-95 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-lg ring-2 ring-amber-400 cursor-pointer transition-all"
                      >
                        <Trophy className="w-4 h-4 text-amber-600" />
                        <span>{isBn ? `শো (${formatAmt(showUnits)})` : `Show (${formatAmt(showUnits)})`}</span>
                      </button>
                    ) : (
                      <div
                        title={
                          isBn
                            ? 'প্রতিপক্ষ এখনো Blind — সীন খেলোয়াড় Show ডাকতে পারবে না।'
                            : 'Opponent is Blind — Seen player cannot call Show.'
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-black/40 border border-amber-400/25 text-amber-200/75 text-xs font-semibold flex items-center gap-1.5 select-none"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{isBn ? 'শো লক (প্রতিপক্ষ Blind)' : 'Show Locked (Blind Rival)'}</span>
                      </div>
                    )
                  ) : (
                    <div
                      title={
                        isBn
                          ? 'শো শুধুমাত্র ২ জন খেলোয়াড় অবশিষ্ট থাকলে ডাকা যায়।'
                          : 'Show is only available when 2 players remain.'
                      }
                      className="hidden sm:flex items-center px-3 text-[11px] text-white/50 border border-white/10 rounded-xl bg-black/20 select-none"
                    >
                      {isBn ? '২ জন বাকি থাকলে শো' : 'Show at 2 players'}
                    </div>
                  )}

                  {/* 6. Pack / Fold */}
                  <button
                    type="button"
                    disabled={!isMyTurn || isProcessingBet}
                    onClick={handlePack}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-950/90 hover:bg-rose-900 active:scale-95 border border-rose-400/50 disabled:opacity-40 text-rose-100 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <ShieldX className="w-4 h-4" />
                    <span>{isBn ? 'প্যাক' : 'Pack'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Play Free Hand Restart Button */}
            {!isMultiplayer && phase === 'ended' && stake === 0 && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={isProcessingBet}
                  onClick={startBotMatch}
                  className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 shadow-lg cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isBn ? 'নতুন তিন পাত্তি হ্যান্ড খেলুন' : 'Play Another Hand'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
