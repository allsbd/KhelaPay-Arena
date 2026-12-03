import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { Users, Eye, Lock, RotateCcw } from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  PlayingCard,
  PlayingCardData,
  shuffleCardList,
  SUIT_NAME_BN,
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

const RANKS_29 = ['J', '9', 'A', '10', 'K', 'Q', '8', '7'] as const;
const PTS_29: Record<string, number> = { J: 3, '9': 2, A: 1, '10': 1, K: 0, Q: 0, '8': 0, '7': 0 };
const POWER_29: Record<string, number> = { J: 8, '9': 7, A: 6, '10': 5, K: 4, Q: 3, '8': 2, '7': 1 };

function build29Deck(): PlayingCardData[] {
  const suits: SuitSymbol[] = ['♠', '♥', '♦', '♣'];
  const cards: PlayingCardData[] = [];
  for (const suit of suits) {
    for (const rank of RANKS_29) {
      cards.push({ suit, rank, value: PTS_29[rank], id: `29_${suit}_${rank}` });
    }
  }
  return shuffleCardList(cards);
}

function getTrickWinner29(
  trick: { seatIndex: number; card: PlayingCardData }[],
  trumpSuit: SuitSymbol,
  trumpRevealed: boolean
): number {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    const curTrump = trumpRevealed && cur.card.suit === trumpSuit;
    const bestTrump = trumpRevealed && best.card.suit === trumpSuit;
    if (curTrump && !bestTrump) {
      best = cur;
    } else if (curTrump && bestTrump) {
      if (POWER_29[cur.card.rank] > POWER_29[best.card.rank]) best = cur;
    } else if (!bestTrump && cur.card.suit === leadSuit && best.card.suit === leadSuit) {
      if (POWER_29[cur.card.rank] > POWER_29[best.card.rank]) best = cur;
    }
  }
  return best.seatIndex;
}

export const TwentyNineGame: React.FC<Props> = ({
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
  const mySeat = multiplayer ? multiplayer.mySeatIndex : 0;
  const partnerSeat = (mySeat + 2) % 4;
  const westSeat = (mySeat + 3) % 4;
  const eastSeat = (mySeat + 1) % 4;

  const [phase, setPhase] = useState<'idle' | 'bidding' | 'trump_pick' | 'playing' | 'ended'>('idle');
  const [hands, setHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [highestBid, setHighestBid] = useState<number>(16);
  const [highestBidderSeat, setHighestBidderSeat] = useState<number>(0);
  const [passedSeats, setPassedSeats] = useState<boolean[]>([false, false, false, false]);
  const [trumpSuit, setTrumpSuit] = useState<SuitSymbol>('♠');
  const [trumpRevealed, setTrumpRevealed] = useState<boolean>(false);
  const [currentTrick, setCurrentTrick] = useState<{ seatIndex: number; card: PlayingCardData }[]>([]);
  const [trickNumber, setTrickNumber] = useState<number>(1);
  const [teamPoints, setTeamPoints] = useState<[number, number]>([0, 0]);
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [settling, setSettling] = useState<boolean>(false);

  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  botWinRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mpState = multiplayer?.room.gameState as
    | {
        phase?: 'bidding' | 'trump_pick' | 'playing';
        hands?: PlayingCardData[][];
        highestBid?: number;
        highestBidderSeat?: number;
        passedSeats?: boolean[];
        trumpSuit?: SuitSymbol;
        trumpRevealed?: boolean;
        currentTrick?: { seatIndex: number; card: PlayingCardData }[];
        trickNumber?: number;
        teamPoints?: [number, number];
        lastEvent?: string;
      }
    | undefined;

  const activePhase = isMultiplayer ? mpState?.phase || 'bidding' : phase;
  const activeHands = isMultiplayer ? mpState?.hands || [[], [], [], []] : hands;
  const activeBid = isMultiplayer ? mpState?.highestBid ?? 16 : highestBid;
  const activeBidder = isMultiplayer ? mpState?.highestBidderSeat ?? 0 : highestBidderSeat;
  const activePassed = isMultiplayer ? mpState?.passedSeats || [false, false, false, false] : passedSeats;
  const activeTrump = isMultiplayer ? mpState?.trumpSuit || '♠' : trumpSuit;
  const activeRevealed = isMultiplayer ? Boolean(mpState?.trumpRevealed) : trumpRevealed;
  const activeTrick = isMultiplayer ? mpState?.currentTrick || [] : currentTrick;
  const activeTrickNo = isMultiplayer ? mpState?.trickNumber ?? 1 : trickNumber;
  const activeTeamPts = isMultiplayer ? mpState?.teamPoints || [0, 0] : teamPoints;
  const activeTurn = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;

  const myTeamIdx = mySeat % 2 === 0 ? 0 : 1;
  const myTeamPts = activeTeamPts[myTeamIdx];
  const oppTeamPts = activeTeamPts[1 - myTeamIdx];
  const bidderTeamIdx = activeBidder % 2 === 0 ? 0 : 1;

  const seatLabels = useMemo(
    () =>
      [0, 1, 2, 3].map((idx) => {
        if (isMultiplayer) return multiplayer!.room.seats[idx]?.displayName || `Seat ${idx + 1}`;
        if (idx === 0) return isBn ? 'আপনি (South)' : 'You (South)';
        if (idx === 2) return isBn ? 'পার্টনার বট (North)' : 'Partner Bot (North)';
        return idx === 1
          ? isBn ? 'প্রতিপক্ষ East' : 'Rival East'
          : isBn ? 'প্রতিপক্ষ West' : 'Rival West';
      }),
    [isBn, isMultiplayer, multiplayer]
  );

  const finishMatch = useCallback(
    (finalPts: [number, number], winningBid: number, bidderSeat: number) => {
      setPhase('ended');
      const bidTeam = bidderSeat % 2 === 0 ? 0 : 1;
      const bidMet = finalPts[bidTeam] >= winningBid;
      const teamAWon = bidTeam === 0 ? bidMet : !bidMet;

      if (teamAWon) {
        soundFx.win();
        const mult = Number((2.1 * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `টিম পার্টনারশিপ জয়! আপনার টিম: ${finalPts[0]} পয়েন্ট বনাম ${finalPts[1]}। জয়: ৳${payout.toFixed(0)} (${mult}x)`
            : `Partnership Victory! Your Team: ${finalPts[0]} vs ${finalPts[1]} pts. Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({
          payout,
          score: finalPts[0] * 10 + 100,
          outcome: 'win'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `প্রতিপক্ষ পার্টনারশিপ জিতেছে (${finalPts[1]} বনাম ${finalPts[0]} পয়েন্ট, বিড ${winningBid})।`
            : `Opponents won contract (${finalPts[1]} vs ${finalPts[0]} pts, bid ${winningBid}).`
        );
        setSettling(true);
        void onFinishRound({
          payout: 0,
          score: finalPts[0] * 10,
          outcome: 'loss'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const suitOrder: Record<SuitSymbol, number> = { '♠': 0, '♥': 1, '♣': 2, '♦': 3 };
    const eval29Strength = (hand: PlayingCardData[]) => {
      const suitCounts: Record<SuitSymbol, number> = { '♠': 0, '♥': 0, '♦': 0, '♣': 0 };
      let sum = 0;
      hand.forEach((c) => {
        suitCounts[c.suit]++;
        sum += (PTS_29[c.rank] || 0) * 3 + (POWER_29[c.rank] || 0) * 0.4;
      });
      return sum + Math.max(...Object.values(suitCounts)) * 1.6;
    };
    const dealt = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = build29Deck();
      const cand = [0, 1, 2, 3].map((i) =>
        deck
          .slice(i * 8, i * 8 + 8)
          .sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit] || POWER_29[b.rank] - POWER_29[a.rank])
      );
      const teamA = eval29Strength(cand[0]) + eval29Strength(cand[2]);
      const teamB = eval29Strength(cand[1]) + eval29Strength(cand[3]);
      return { deal: cand, userEdgeScore: teamA - teamB };
    });
    setHands(dealt);
    setHighestBid(16);
    setHighestBidderSeat(0);
    setPassedSeats([false, false, false, false]);
    setTrumpSuit('♠');
    setTrumpRevealed(false);
    setCurrentTrick([]);
    setTrickNumber(1);
    setTeamPoints([0, 0]);
    setTurnSeat(0);
    setPhase('bidding');
    setStatusMsg(
      isBn
        ? '২৯ তাস ডিল হয়েছে! বিড ১৭–২২ ডাকুন অথবা Pass করুন।'
        : '29 Partnership dealt! Call bid 17–22 or Pass.'
    );
  }, [isBn]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [isMultiplayer, startBotMatch]);

  // Bot Bidding Loop with fresh dependencies
  useEffect(() => {
    if (isMultiplayer || phase !== 'bidding' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat] || [];
      const handPts = botHand.reduce((acc, c) => acc + (PTS_29[c.rank] || 0), 0);
      const canBid = !passedSeats[turnSeat] && handPts >= 6 && highestBid < 19 && Math.random() < 0.55;
      const nextPassed = [...passedSeats];
      let nextBid = highestBid;
      let nextBidder = highestBidderSeat;

      if (canBid) {
        nextBid = highestBid + 1;
        nextBidder = turnSeat;
        setHighestBid(nextBid);
        setHighestBidderSeat(nextBidder);
      } else {
        nextPassed[turnSeat] = true;
        setPassedSeats(nextPassed);
      }

      const activeBidders = nextPassed.filter((p) => !p).length;
      if (activeBidders <= 1) {
        if (nextBidder === 0) {
          setPhase('trump_pick');
          setTurnSeat(0);
          setStatusMsg(
            isBn
              ? `আপনি ${nextBid} বিড জিতেছেন! এবার গোপন ট্রাম্প স্যুট বেছে নিন।`
              : `You won the ${nextBid}-pt contract! Pick your hidden Trump suit.`
          );
        } else {
          const counts: Record<SuitSymbol, number> = { '♠': 0, '♥': 0, '♦': 0, '♣': 0 };
          (hands[nextBidder] || []).forEach((c) => {
            counts[c.suit] += 1 + (PTS_29[c.rank] || 0);
          });
          const bestSuit = (Object.keys(counts) as SuitSymbol[]).sort((a, b) => counts[b] - counts[a])[0];
          setTrumpSuit(bestSuit);
          setPhase('playing');
          setTurnSeat(nextBidder);
          setStatusMsg(
            isBn
              ? `${seatLabels[nextBidder]} ${nextBid} বিড নিয়ে গোপন ট্রাম্প সেট করেছে।`
              : `${seatLabels[nextBidder]} won bid ${nextBid} and locked hidden Trump.`
          );
        }
        return;
      }

      let nextTurn = (turnSeat + 1) % 4;
      while (nextPassed[nextTurn] && nextTurn !== nextBidder) {
        nextTurn = (nextTurn + 1) % 4;
      }
      setTurnSeat(nextTurn);
    }, 620);
    return () => window.clearTimeout(t);
  }, [hands, highestBid, highestBidderSeat, isBn, isMultiplayer, passedSeats, phase, seatLabels, turnSeat]);

  // Bot Trick Playing Loop with fresh dependencies
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat];
      if (!botHand || botHand.length === 0) return;

      const leadSuit = currentTrick[0]?.card.suit;
      const matching = leadSuit ? botHand.filter((c) => c.suit === leadSuit) : botHand;
      let nextRevealed = trumpRevealed;
      const isRivalBot = turnSeat === 1 || turnSeat === 3;
      const winRate = botWinRateRef.current;

      let chosen: PlayingCardData;
      if (matching.length > 0) {
        const sorted = [...matching].sort((a, b) => POWER_29[b.rank] - POWER_29[a.rank]);
        if (isRivalBot && winRate >= 60 && sorted.length > 1 && Math.random() < (winRate - 55) / 60) {
          chosen = sorted[sorted.length - 1];
        } else if (isRivalBot && winRate <= 35) {
          chosen = sorted[0];
        } else {
          chosen = currentTrick.length === 0 ? sorted[0] : sorted[sorted.length - 1];
        }
      } else {
        const rivalHoldsBackTrump = isRivalBot && winRate >= 75 && Math.random() < (winRate - 65) / 55;
        if (!nextRevealed && !rivalHoldsBackTrump && botHand.some((c) => c.suit === trumpSuit)) {
          nextRevealed = true;
          setTrumpRevealed(true);
        }
        const trumps = nextRevealed && !rivalHoldsBackTrump ? botHand.filter((c) => c.suit === trumpSuit) : [];
        chosen = trumps.length > 0 ? trumps[0] : botHand[botHand.length - 1];
      }

      soundFx.card();
      const nextHands = hands.map((h, i) => (i === turnSeat ? h.filter((c) => c.id !== chosen.id) : h));
      const nextTrick = [...currentTrick, { seatIndex: turnSeat, card: chosen }];

      if (nextTrick.length === 4) {
        const winSeat = getTrickWinner29(nextTrick, trumpSuit, nextRevealed);
        const trickPts =
          nextTrick.reduce((acc, p) => acc + (PTS_29[p.card.rank] || 0), 0) + (trickNumber === 8 ? 1 : 0);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const nextTeamPts: [number, number] = [
          teamPoints[0] + (winTeam === 0 ? trickPts : 0),
          teamPoints[1] + (winTeam === 1 ? trickPts : 0)
        ];
        setHands(nextHands);
        setTeamPoints(nextTeamPts);
        setCurrentTrick([]);

        if (trickNumber >= 8) {
          finishMatch(nextTeamPts, highestBid, highestBidderSeat);
          return;
        }
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
        setStatusMsg(
          isBn
            ? `হাত #${trickNumber} জিতেছেন ${seatLabels[winSeat]} (+${trickPts} পয়েন্ট)।`
            : `Trick #${trickNumber} won by ${seatLabels[winSeat]} (+${trickPts} pts).`
        );
      } else {
        setHands(nextHands);
        setCurrentTrick(nextTrick);
        setTurnSeat((turnSeat + 1) % 4);
      }
    }, 700);
    return () => window.clearTimeout(t);
  }, [currentTrick, finishMatch, hands, highestBid, highestBidderSeat, isBn, isMultiplayer, phase, seatLabels, teamPoints, trickNumber, trumpRevealed, trumpSuit, turnSeat]);

  const handlePlayerBid = async (bidVal: number | 'pass') => {
    if (activePhase !== 'bidding' || activeTurn !== mySeat) return;
    soundFx.click();
    const nextPassed = [...activePassed];
    let nextBid = activeBid;
    let nextBidder = activeBidder;
    if (bidVal === 'pass') {
      nextPassed[mySeat] = true;
    } else {
      nextBid = bidVal;
      nextBidder = mySeat;
    }

    const activeBidders = nextPassed.filter((p) => !p).length;
    if (isMultiplayer && multiplayer && mpState) {
      if (activeBidders <= 1) {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            highestBid: nextBid,
            highestBidderSeat: nextBidder,
            passedSeats: nextPassed,
            phase: 'trump_pick',
            lastEvent: `${seatLabels[nextBidder]} won bid ${nextBid}`
          },
          nextBidder
        );
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            highestBid: nextBid,
            highestBidderSeat: nextBidder,
            passedSeats: nextPassed
          },
          (mySeat + 1) % 4
        );
      }
      return;
    }

    setPassedSeats(nextPassed);
    setHighestBid(nextBid);
    setHighestBidderSeat(nextBidder);
    if (activeBidders <= 1) {
      if (nextBidder === 0) setPhase('trump_pick');
      else {
        setPhase('playing');
        setTurnSeat(nextBidder);
      }
    } else {
      setTurnSeat((mySeat + 1) % 4);
    }
  };

  const handlePickTrump = async (suit: SuitSymbol) => {
    soundFx.ding();
    if (isMultiplayer && multiplayer && mpState) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          trumpSuit: suit,
          trumpRevealed: false,
          phase: 'playing',
          lastEvent: `Hidden Trump locked by ${seatLabels[mySeat]}`
        },
        mySeat
      );
      return;
    }
    setTrumpSuit(suit);
    setPhase('playing');
    setTurnSeat(0);
    setStatusMsg(
      isBn
        ? `গোপন ট্রাম্প (${SUIT_NAME_BN[suit]}) সেট হয়েছে! ১ম কার্ড চালুন।`
        : `Hidden Trump locked! Lead the first card.`
    );
  };

  const handleRevealTrump = async () => {
    if (activeRevealed || activeTurn !== mySeat) return;
    soundFx.ding();
    if (isMultiplayer && multiplayer && mpState) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          trumpRevealed: true,
          lastEvent: `Trump revealed: ${activeTrump}`
        },
        activeTurn
      );
    } else {
      setTrumpRevealed(true);
      setStatusMsg(
        isBn
          ? `ট্রাম্প প্রকাশিত: ${SUIT_NAME_BN[activeTrump]}!`
          : `Hidden Trump revealed: ${activeTrump}!`
      );
    }
  };

  const handlePlayCard = async (card: PlayingCardData) => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return;
    const myHand = activeHands[mySeat] || [];
    const leadSuit = activeTrick[0]?.card.suit;
    const hasLeadSuit = leadSuit ? myHand.some((c) => c.suit === leadSuit) : false;
    if (leadSuit && hasLeadSuit && card.suit !== leadSuit) return;

    soundFx.card();
    const nextHands = activeHands.map((h, i) => (i === mySeat ? h.filter((c) => c.id !== card.id) : h));
    const nextTrick = [...activeTrick, { seatIndex: mySeat, card }];

    if (isMultiplayer && multiplayer && mpState) {
      if (nextTrick.length === 4) {
        const winSeat = getTrickWinner29(nextTrick, activeTrump, activeRevealed);
        const pts =
          nextTrick.reduce((acc, p) => acc + (PTS_29[p.card.rank] || 0), 0) + (activeTrickNo === 8 ? 1 : 0);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const nextPts: [number, number] = [
          activeTeamPts[0] + (winTeam === 0 ? pts : 0),
          activeTeamPts[1] + (winTeam === 1 ? pts : 0)
        ];
        if (activeTrickNo >= 8) {
          const bidTeam = activeBidder % 2 === 0 ? 0 : 1;
          const bidMet = nextPts[bidTeam] >= activeBid;
          const winningSeat = (bidTeam === 0 ? bidMet : !bidMet) ? 0 : 1;
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winningSeat,
            finalGameState: {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              teamPoints: nextPts,
              lastEvent: `Match finished! Team A ${nextPts[0]} vs Team B ${nextPts[1]}`
            },
            note: '29 Card Partnership match complete'
          });
        } else {
          await multiplayer.onSyncMove(
            {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              trickNumber: activeTrickNo + 1,
              teamPoints: nextPts,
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
      const winSeat = getTrickWinner29(nextTrick, trumpSuit, trumpRevealed);
      const pts =
        nextTrick.reduce((acc, p) => acc + (PTS_29[p.card.rank] || 0), 0) + (trickNumber === 8 ? 1 : 0);
      const winTeam = winSeat % 2 === 0 ? 0 : 1;
      const nextPts: [number, number] = [
        teamPoints[0] + (winTeam === 0 ? pts : 0),
        teamPoints[1] + (winTeam === 1 ? pts : 0)
      ];
      setTeamPoints(nextPts);
      setCurrentTrick([]);
      if (trickNumber >= 8) {
        finishMatch(nextPts, highestBid, highestBidderSeat);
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
  const leadSuit = activeTrick[0]?.card.suit;
  const isVoidInLead = Boolean(leadSuit && !myHand.some((c) => c.suit === leadSuit));
  const myHandPts = myHand.reduce((acc, c) => acc + (PTS_29[c.rank] || 0), 0);
  const mult = Number((2.1 * payoutScale).toFixed(2));

  const cardBySeat = (sIdx: number) => activeTrick.find((p) => p.seatIndex === sIdx)?.card;

  return (
    <CardTableSurface theme="emerald">
      {/* Top Partnership Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? '২৯ তাস পার্টনারশিপ (২v২)' : '29 Partnership Table (2v2)'}
            </div>
            <div className="text-[11px] text-emerald-100/80">
              {isBn
                ? 'J(৩) · 9(২) · A(১) · 10(১) + শেষ হাত(১) = ২৯'
                : 'J(3) · 9(2) · A(1) · 10(1) + Last(1) = 29 pts'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <CasinoPotBadge label={isBn ? `জয় (${mult}x)` : `Win (${mult}x)`} value={`৳${(stake * mult).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/45 text-emerald-200 font-bold">
            {isBn ? 'আমাদের:' : 'Us:'} {myTeamPts}
            {bidderTeamIdx === myTeamIdx ? `/${activeBid}` : ''}
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-200 font-bold">
            {isBn ? 'প্রতিপক্ষ:' : 'Opp:'} {oppTeamPts}
            {bidderTeamIdx !== myTeamIdx ? `/${activeBid}` : ''}
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-amber-300/40 text-amber-300 flex items-center gap-1 font-bold">
            {activeRevealed ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {activeRevealed ? activeTrump : '???'}
          </div>
        </div>
      </div>

      {/* Compass Seats + 4-Way Center Trick Table */}
      <div className="space-y-4">
        {/* Top Partner Seat */}
        <div className="max-w-[230px] mx-auto">
          <TableSeatPod
            name={seatLabels[partnerSeat]}
            subtitle={isBn ? `${activeHands[partnerSeat]?.length ?? 0} তাস` : `${activeHands[partnerSeat]?.length ?? 0} cards`}
            isPartner
            isTurn={activeTurn === partnerSeat && activePhase !== 'ended'}
            isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[partnerSeat]?.isBot)}
            turnLabel={isBn ? 'চাল' : 'TURN'}
            cardsCount={activeHands[partnerSeat]?.length ?? 0}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          {/* West Opponent */}
          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[westSeat]}
              subtitle={isBn ? `${activeHands[westSeat]?.length ?? 0} তাস` : `${activeHands[westSeat]?.length ?? 0} cards`}
              isTurn={activeTurn === westSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[westSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[westSeat]?.length ?? 0}
            />
          </div>

          {/* Center Trick Felt */}
          <div className="sm:col-span-6 p-4 rounded-3xl bg-black/30 border border-amber-300/25 min-h-[170px] flex flex-col items-center justify-center gap-2.5">
            {activePhase === 'bidding' ? (
              <div className="text-center space-y-2.5 w-full">
                <div className="text-xs font-bold text-amber-200">
                  {isBn
                    ? `বর্তমান বিড: ${activeBid} (${seatLabels[activeBidder]}) · আপনার হাতে ${myHandPts} পয়েন্ট`
                    : `Current Bid: ${activeBid} (${seatLabels[activeBidder]}) · Your hand: ${myHandPts} pts`}
                </div>
                {activeTurn === mySeat ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {[17, 18, 19, 20, 22].filter((v) => v > activeBid).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => void handlePlayerBid(b)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow cursor-pointer"
                      >
                        Bid {b}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => void handlePlayerBid('pass')}
                      className="min-h-[40px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs cursor-pointer"
                    >
                      Pass
                    </button>
                  </div>
                ) : (
                  <div className="text-xs text-white/75">
                    {isBn ? 'বটদের বিড চলছে...' : 'Rivals bidding...'}
                  </div>
                )}
              </div>
            ) : activePhase === 'trump_pick' ? (
              <div className="text-center space-y-2.5">
                <div className="text-xs font-bold text-amber-200">
                  {isBn ? 'গোপন ট্রাম্প (Trump) স্যুট নির্বাচন করুন:' : 'Select Your Hidden Trump Suit:'}
                </div>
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
              </div>
            ) : (
              <div className="w-full space-y-2">
                <div className="text-[11px] font-mono text-center text-emerald-200/85 tabular-nums">
                  {isBn ? `হাত #${activeTrickNo} / ৮` : `Trick #${activeTrickNo} / 8`}
                </div>
                {/* 4-Direction Compass Trick Table */}
                <div className="grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center max-w-[230px] mx-auto min-h-[120px]">
                  <div className="col-start-2 row-start-1">
                    {cardBySeat(partnerSeat) ? <PlayingCard card={cardBySeat(partnerSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-1 row-start-2">
                    {cardBySeat(westSeat) ? <PlayingCard card={cardBySeat(westSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-2 row-start-2 text-[10px] font-mono text-amber-200/70">
                    {activeRevealed ? activeTrump : '♠♥'}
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

          {/* East Opponent */}
          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[eastSeat]}
              subtitle={isBn ? `${activeHands[eastSeat]?.length ?? 0} তাস` : `${activeHands[eastSeat]?.length ?? 0} cards`}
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
            activePhase === 'playing' && activeTurn === mySeat
              ? leadSuit
                ? isVoidInLead
                  ? isBn
                    ? `হাতে ${leadSuit} নেই — ট্রাম্প দেখতে Reveal চাপুন বা যেকোনো কার্ড খেলুন`
                    : `No ${leadSuit} left — Reveal Trump or play any card`
                  : isBn
                    ? `হাইলাইট করা ${leadSuit} স্যুটের কার্ড থেকে ১টি খেলুন`
                    : `Tap a highlighted ${leadSuit} card to follow suit`
                : isBn
                  ? 'আপনার চাল — যেকোনো কার্ড খেলে হাত শুরু করুন'
                  : 'Your lead — tap any card to open the trick'
              : statusMsg || (isBn ? 'খেলা চলছে...' : 'Match in progress...')
          }
          rightSlot={
            activePhase === 'playing' && activeTurn === mySeat && !activeRevealed && isVoidInLead ? (
              <button
                type="button"
                onClick={() => void handleRevealTrump()}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {isBn ? 'ট্রাম্প প্রকাশ করুন' : 'Reveal Trump'}
              </button>
            ) : undefined
          }
        />

        {/* My Hand */}
        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 pt-2 border-t border-white/15">
          {myHand.map((card, idx) => {
            const isLegal =
              activePhase === 'playing' &&
              activeTurn === mySeat &&
              (!leadSuit || card.suit === leadSuit || isVoidInLead);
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
              {isBn ? 'নতুন ফ্রি পার্টনারশিপ রাউন্ড' : 'Play Free Partnership Hand'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
