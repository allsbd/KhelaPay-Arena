import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { RotateCcw, Shield, Sparkles, Spade } from 'lucide-react';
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

function sortSpadesHand(hand: PlayingCardData[]): PlayingCardData[] {
  return [...hand].sort(
    (a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank)
  );
}

function getSpadesWinner(trick: { seatIndex: number; card: PlayingCardData }[]): number {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    const curSpade = cur.card.suit === '♠';
    const bestSpade = best.card.suit === '♠';
    if (curSpade && !bestSpade) {
      best = cur;
    } else if (curSpade && bestSpade) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    } else if (!bestSpade && cur.card.suit === leadSuit && best.card.suit === leadSuit) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    }
  }
  return best.seatIndex;
}

function getLegalSpadesCards(
  hand: PlayingCardData[],
  trick: { seatIndex: number; card: PlayingCardData }[],
  spadesBroken: boolean
): PlayingCardData[] {
  if (trick.length === 0) {
    if (spadesBroken) return hand;
    const nonSpades = hand.filter((c) => c.suit !== '♠');
    return nonSpades.length > 0 ? nonSpades : hand;
  }
  const leadSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  return sameSuit.length > 0 ? sameSuit : hand;
}

function estimateSpadesBid(hand: PlayingCardData[]): number {
  const spades = hand.filter((c) => c.suit === '♠');
  const highCount = hand.filter((c) => c.rank === 'A' || c.rank === 'K').length;
  if (highCount === 0 && spades.length <= 1 && hand.every((c) => rankOrderHighAce(c.rank) <= 10)) {
    return 0; // Bold Nil opportunity
  }
  let est = 0;
  hand.forEach((c) => {
    if (c.rank === 'A') est += 0.95;
    else if (c.rank === 'K') est += 0.65;
    else if (c.rank === 'Q' && c.suit === '♠') est += 0.6;
    else if (c.suit === '♠' && rankOrderHighAce(c.rank) >= 9) est += 0.55;
  });
  if (spades.length >= 4) est += 0.6;
  return Math.max(1, Math.min(7, Math.round(est)));
}

function scoreSpadesTeam(
  bids: number[],
  tricks: number[],
  seatA: number,
  seatB: number
): { points: number; contract: number; made: number; nilBonus: number; nilSet: number } {
  const bA = bids[seatA];
  const bB = bids[seatB];
  const tA = tricks[seatA];
  const tB = tricks[seatB];

  let nilBonus = 0;
  let nilSet = 0;
  let teamBid = 0;
  let teamTricks = 0;

  if (bA === 0) {
    if (tA === 0) nilBonus += 100;
    else nilSet += 100;
  } else {
    teamBid += bA;
    teamTricks += tA;
  }

  if (bB === 0) {
    if (tB === 0) nilBonus += 100;
    else nilSet += 100;
  } else {
    teamBid += bB;
    teamTricks += tB;
  }

  let basePts = 0;
  if (teamBid > 0) {
    if (teamTricks >= teamBid) {
      basePts = teamBid * 10 + (teamTricks - teamBid);
    } else {
      basePts = -teamBid * 10;
    }
  }
  return {
    points: basePts + nilBonus - nilSet,
    contract: teamBid,
    made: teamTricks,
    nilBonus,
    nilSet
  };
}

export const SpadesPartnerGame: React.FC<Props> = ({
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

  const [hands, setHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [bids, setBids] = useState<(number | null)[]>([null, null, null, null]);
  const [tricksWon, setTricksWon] = useState<number[]>([0, 0, 0, 0]);
  const [spadesBroken, setSpadesBroken] = useState(false);
  const [currentTrick, setCurrentTrick] = useState<{ seatIndex: number; card: PlayingCardData }[]>([]);
  const [trickNumber, setTrickNumber] = useState(1);
  const [turnSeat, setTurnSeat] = useState(0);
  const [phase, setPhase] = useState<'bidding' | 'playing' | 'ended'>('bidding');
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
        phase?: 'bidding' | 'playing' | 'ended';
        hands?: PlayingCardData[][];
        bids?: (number | null)[];
        tricksWon?: number[];
        spadesBroken?: boolean;
        currentTrick?: { seatIndex: number; card: PlayingCardData }[];
        trickNumber?: number;
        lastTrick?: { seatIndex: number; card: PlayingCardData }[];
        lastEvent?: string;
      }
    | undefined;
  const activeHands: PlayingCardData[][] = isMultiplayer ? mpState?.hands || [[], [], [], []] : hands;
  const activeBids: (number | null)[] = isMultiplayer ? mpState?.bids || [null, null, null, null] : bids;
  const activeTricks: number[] = isMultiplayer ? mpState?.tricksWon || [0, 0, 0, 0] : tricksWon;
  const activeSpadesBroken: boolean = isMultiplayer ? Boolean(mpState?.spadesBroken) : spadesBroken;
  const activeTrick: { seatIndex: number; card: PlayingCardData }[] = isMultiplayer ? mpState?.currentTrick || [] : currentTrick;
  const activeTrickNo: number = isMultiplayer ? mpState?.trickNumber ?? 1 : trickNumber;
  const activeTurn: number = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;
  const activePhase: 'bidding' | 'playing' | 'ended' = isMultiplayer
    ? multiplayer?.room.status === 'completed'
      ? 'ended'
      : mpState?.phase || 'bidding'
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
    (finalBids: number[], finalTricks: number[]) => {
      setPhase('ended');
      const teamA = scoreSpadesTeam(finalBids, finalTricks, 0, 2);
      const teamB = scoreSpadesTeam(finalBids, finalTricks, 1, 3);
      const myScore = myTeamIdx === 0 ? teamA : teamB;
      const oppScore = myTeamIdx === 0 ? teamB : teamA;

      if (myScore.points > oppScore.points) {
        soundFx.win();
        const nilSuccess = myScore.nilBonus > 0;
        const mult = Number(((nilSuccess ? 2.8 : 2.3) * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `পার্টনারশিপ জয়! আমাদের পয়েন্ট ${myScore.points} বনাম ${oppScore.points}${nilSuccess ? ' (Nil বোনাস!)' : ''} · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `Partnership Victory! Us ${myScore.points} vs Opp ${oppScore.points}${nilSuccess ? ' (Nil Bonus!)' : ''} · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({
          payout,
          score: Math.max(10, myScore.points + 200),
          outcome: 'win'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else if (myScore.points === oppScore.points) {
        soundFx.ding();
        setStatusMsg(
          isBn
            ? `ম্যাচ ড্র! উভয় টিম ${myScore.points} পয়েন্ট পেয়েছে।`
            : `Tie Match! Both teams scored ${myScore.points} points.`
        );
        setSettling(true);
        void onFinishRound({
          payout: stake,
          score: Math.max(10, myScore.points + 120),
          outcome: 'draw'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `প্রতিপক্ষ টিম জিতেছে (${oppScore.points} বনাম ${myScore.points} পয়েন্ট)।`
            : `Rival partnership won (${oppScore.points} vs ${myScore.points} pts).`
        );
        setSettling(true);
        void onFinishRound({
          payout: 0,
          score: Math.max(0, myScore.points + 80),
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
    const evalSpades = (hand: PlayingCardData[]) => {
      let val = 0;
      hand.forEach((c) => {
        if (c.suit === '♠') val += 1.9 + rankOrderHighAce(c.rank) * 0.16;
        else if (c.rank === 'A') val += 2.3;
        else if (c.rank === 'K') val += 1.4;
      });
      return val;
    };

    const dealt = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck());
      const cand = [0, 1, 2, 3].map((i) => sortSpadesHand(deck.slice(i * 13, i * 13 + 13)));
      const teamA = evalSpades(cand[0]) + evalSpades(cand[2]);
      const teamB = evalSpades(cand[1]) + evalSpades(cand[3]);
      return { deal: cand, userEdgeScore: teamA - teamB };
    });

    setHands(dealt);
    setBids([null, null, null, null]);
    setTricksWon([0, 0, 0, 0]);
    setSpadesBroken(false);
    setCurrentTrick([]);
    setTrickNumber(1);
    setTurnSeat(0);
    setPhase('bidding');
    setStatusMsg(
      isBn
        ? 'স্পেডস পার্টনারশিপ শুরু! Nil (০) বা ১–৭ ট্রিক বিড নির্বাচন করুন।'
        : 'Partnership Spades dealt! Call Nil (0) or bid 1–7 tricks.'
    );
  }, [isBn]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [isMultiplayer, startBotMatch]);

  // Bot Bidding Loop
  useEffect(() => {
    if (isMultiplayer || phase !== 'bidding' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat] || [];
      const est = estimateSpadesBid(botHand);
      const nextBids = [...bids];
      nextBids[turnSeat] = est;
      setBids(nextBids);
      soundFx.click();

      if (nextBids.every((b) => b !== null)) {
        setPhase('playing');
        setTurnSeat(0);
        setStatusMsg(
          isBn
            ? `বিড সম্পন্ন! পার্টনার টিম কনট্র্যাক্ট: ${(nextBids[0] || 0) + (nextBids[2] || 0)} হাত।`
            : `Bidding locked! Your Team Contract: ${(nextBids[0] || 0) + (nextBids[2] || 0)} tricks.`
        );
      } else {
        setTurnSeat((turnSeat + 1) % 4);
      }
    }, 520);
    return () => window.clearTimeout(t);
  }, [bids, hands, isBn, isMultiplayer, phase, turnSeat]);

  // Bot Playing Loop
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat];
      if (!botHand || botHand.length === 0) return;

      const legal = getLegalSpadesCards(botHand, currentTrick, spadesBroken);
      const sortedHigh = [...legal].sort((a, b) => rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank));
      const sortedLow = [...sortedHigh].reverse();
      const isNilBot = bids[turnSeat] === 0;
      const isRivalBot = turnSeat === 1 || turnSeat === 3;
      const partnerIdx = (turnSeat + 2) % 4;
      const currentWinnerSeat = currentTrick.length > 0 ? getSpadesWinner(currentTrick) : -1;
      const partnerWinning = currentWinnerSeat === partnerIdx;

      let chosen: PlayingCardData;
      if (isNilBot) {
        chosen = sortedLow[0];
      } else if (currentTrick.length === 0) {
        const winRate = botWinRateRef.current;
        if (isRivalBot && winRate <= 35) {
          chosen = sortedLow[0];
        } else {
          chosen = sortedHigh[0];
        }
      } else if (partnerWinning) {
        chosen = sortedLow[0];
      } else {
        // Check if legal cards can actually beat the current trick winner
        const beatingCards = sortedLow.filter((c) => getSpadesWinner([...currentTrick, { seatIndex: turnSeat, card: c }]) === turnSeat);
        if (beatingCards.length > 0) {
          chosen = beatingCards[0]; // Win with lowest winning card
        } else {
          chosen = sortedLow[0]; // Dump lowest card
        }
      }

      soundFx.card();
      const nextBroken = spadesBroken || (currentTrick.length > 0 && chosen.suit === '♠' && currentTrick[0].card.suit !== '♠');
      if (nextBroken && !spadesBroken) setSpadesBroken(true);

      const nextHands = hands.map((h, i) => (i === turnSeat ? h.filter((c) => c.id !== chosen.id) : h));
      const nextTrick = [...currentTrick, { seatIndex: turnSeat, card: chosen }];

      if (nextTrick.length === 4) {
        const winSeat = getSpadesWinner(nextTrick);
        const nextTricks = tricksWon.map((v, i) => (i === winSeat ? v + 1 : v));
        setHands(nextHands);
        setTricksWon(nextTricks);
        setCurrentTrick([]);

        if (trickNumber >= 13) {
          finishMatch(bids.map((b) => b ?? 1), nextTricks);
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
  }, [bids, currentTrick, finishMatch, hands, isBn, isMultiplayer, phase, seatLabels, spadesBroken, trickNumber, tricksWon, turnSeat]);

  const handlePlaceBid = async (bidVal: number) => {
    if (activePhase !== 'bidding' || activeTurn !== mySeat) return;
    soundFx.click();
    const nextBids = [...activeBids];
    nextBids[mySeat] = bidVal;
    const allBid = nextBids.every((b) => b !== null);

    if (isMultiplayer && multiplayer && mpState) {
      if (allBid) {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            bids: nextBids,
            phase: 'playing',
            lastEvent: `All bids locked! Team A: ${(nextBids[0] || 0) + (nextBids[2] || 0)} vs Team B: ${(nextBids[1] || 0) + (nextBids[3] || 0)}`
          },
          0
        );
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            bids: nextBids,
            lastEvent: `${seatLabels[mySeat]} bid ${bidVal === 0 ? 'Nil' : bidVal}`
          },
          (mySeat + 1) % 4
        );
      }
      return;
    }

    setBids(nextBids);
    if (allBid) {
      setPhase('playing');
      setTurnSeat(0);
    } else {
      setTurnSeat((mySeat + 1) % 4);
    }
  };

  const handlePlayCard = async (card: PlayingCardData) => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return;
    const myHand = activeHands[mySeat] || [];
    const legal = getLegalSpadesCards(myHand, activeTrick, activeSpadesBroken);
    if (!legal.some((c) => c.id === card.id)) return;

    soundFx.card();
    const nextBroken = activeSpadesBroken || (activeTrick.length > 0 && card.suit === '♠' && activeTrick[0].card.suit !== '♠');
    const nextHands = activeHands.map((h, i) => (i === mySeat ? h.filter((c) => c.id !== card.id) : h));
    const nextTrick = [...activeTrick, { seatIndex: mySeat, card }];

    if (isMultiplayer && multiplayer && mpState) {
      if (nextTrick.length === 4) {
        const winSeat = getSpadesWinner(nextTrick);
        const nextTricks = activeTricks.map((v, i) => (i === winSeat ? v + 1 : v));
        if (activeTrickNo >= 13) {
          const finalBids = activeBids.map((b) => b ?? 1);
          const teamA = scoreSpadesTeam(finalBids, nextTricks, 0, 2);
          const teamB = scoreSpadesTeam(finalBids, nextTricks, 1, 3);
          const winSeatFinal = teamA.points >= teamB.points ? 0 : 1;
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winSeatFinal,
            finalGameState: {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              tricksWon: nextTricks,
              spadesBroken: nextBroken,
              lastEvent: `Final Score — Team A: ${teamA.points} vs Team B: ${teamB.points}`
            },
            note: 'Partnership Spades complete'
          });
        } else {
          await multiplayer.onSyncMove(
            {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              trickNumber: activeTrickNo + 1,
              tricksWon: nextTricks,
              spadesBroken: nextBroken,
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
            currentTrick: nextTrick,
            spadesBroken: nextBroken
          },
          (mySeat + 1) % 4
        );
      }
      return;
    }

    if (nextBroken && !spadesBroken) setSpadesBroken(true);
    setHands(nextHands);
    if (nextTrick.length === 4) {
      const winSeat = getSpadesWinner(nextTrick);
      const nextTricks = tricksWon.map((v, i) => (i === winSeat ? v + 1 : v));
      setTricksWon(nextTricks);
      setCurrentTrick([]);
      if (trickNumber >= 13) {
        finishMatch(bids.map((b) => b ?? 1), nextTricks);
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
    return new Set(getLegalSpadesCards(myHand, activeTrick, activeSpadesBroken).map((c) => c.id));
  }, [activePhase, activeSpadesBroken, activeTrick, activeTurn, myHand, mySeat]);

  const myTeamBid = (activeBids[mySeat] ?? 0) + (activeBids[partnerSeat] ?? 0);
  const myTeamTricks = activeTricks[mySeat] + activeTricks[partnerSeat];
  const oppTeamBid = (activeBids[eastSeat] ?? 0) + (activeBids[westSeat] ?? 0);
  const oppTeamTricks = activeTricks[eastSeat] + activeTricks[westSeat];
  const mult = Number((2.3 * payoutScale).toFixed(2));
  const cardBySeat = (sIdx: number) => activeTrick.find((p) => p.seatIndex === sIdx)?.card;

  const formatBidSub = (sIdx: number) => {
    const b = activeBids[sIdx];
    const w = activeTricks[sIdx];
    if (b === null) return isBn ? 'বিড বাকি' : 'Pending bid';
    return isBn
      ? `বিড ${b === 0 ? 'Nil' : b} · জয় ${w}`
      : `Bid ${b === 0 ? 'Nil' : b} · Won ${w}`;
  };

  return (
    <CardTableSurface theme="royal_blue">
      {/* Top Partnership Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Spade className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'স্পেডস পার্টনারশিপ (২v২)' : 'Partnership Spades (2v2)'}
            </div>
            <div className="text-[11px] text-sky-100/80">
              {isBn
                ? '♠ স্থায়ী ট্রাম্প · Nil (০) বিডে +১০০ বোনাস'
                : '♠ Always Trump · Nil (0) Bid +100 Bonus'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <CasinoPotBadge label={isBn ? `জয় (${mult}x)` : `Win (${mult}x)`} value={`৳${(stake * mult).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/45 text-emerald-200 font-bold flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            {isBn ? 'আমাদের:' : 'Us:'} {myTeamTricks}/{myTeamBid || '?'}
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-200 font-bold">
            {isBn ? 'প্রতিপক্ষ:' : 'Opp:'} {oppTeamTricks}/{oppTeamBid || '?'}
          </div>
        </div>
      </div>

      {/* Compass Seats + 4-Way Center Trick Table */}
      <div className="space-y-4">
        <div className="max-w-[240px] mx-auto">
          <TableSeatPod
            name={seatLabels[partnerSeat]}
            subtitle={formatBidSub(partnerSeat)}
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
              subtitle={formatBidSub(westSeat)}
              isTurn={activeTurn === westSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[westSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[westSeat]?.length ?? 0}
            />
          </div>

          <div className="sm:col-span-6 p-4 rounded-3xl bg-black/30 border border-amber-300/25 min-h-[175px] flex flex-col items-center justify-center gap-2.5">
            {activePhase === 'bidding' ? (
              <div className="text-center space-y-2.5 w-full">
                <div className="text-xs font-bold text-amber-200">
                  {isBn
                    ? 'এই রাউন্ডে আপনার দলের জন্য কত হাত জিতবেন?'
                    : 'Call your tricks for the team contract:'}
                </div>
                {activeTurn === mySeat ? (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePlaceBid(0)}
                      className="min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-400 hover:brightness-105 text-slate-950 font-extrabold text-xs shadow flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isBn ? 'Nil (০)' : 'Nil (0)'}
                    </button>
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => void handlePlaceBid(n)}
                        className="min-h-[38px] w-10 rounded-xl bg-white/15 hover:bg-amber-400 hover:text-slate-950 text-white font-extrabold text-xs border border-white/20 transition-colors cursor-pointer"
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-white/75">
                    {isBn ? `${seatLabels[activeTurn]} বিড করছেন...` : `${seatLabels[activeTurn]} is bidding...`}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full space-y-2">
                <div className="flex items-center justify-center gap-3 text-[11px] font-mono text-sky-200/85 tabular-nums">
                  <span>{isBn ? `হাত #${activeTrickNo} / ১৩` : `Trick #${activeTrickNo} / 13`}</span>
                  <span className={activeSpadesBroken ? 'text-amber-300 font-bold' : 'text-white/60'}>
                    {activeSpadesBroken
                      ? isBn ? '♠ ব্রোকেন' : '♠ Broken'
                      : isBn ? '♠ লিড লকড' : '♠ Lead Locked'}
                  </span>
                </div>
                <div className="grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center max-w-[230px] mx-auto min-h-[120px]">
                  <div className="col-start-2 row-start-1">
                    {cardBySeat(partnerSeat) ? <PlayingCard card={cardBySeat(partnerSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-1 row-start-2">
                    {cardBySeat(westSeat) ? <PlayingCard card={cardBySeat(westSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-2 row-start-2 text-lg text-amber-300/80 font-bold">♠</div>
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
              subtitle={formatBidSub(eastSeat)}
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
            activePhase === 'bidding' && activeTurn === mySeat
              ? isBn
                ? 'আপনার পালা: Nil (০) বা ১–৭ ট্রিক বিড দিন'
                : 'Your turn: Choose Nil (0) or bid 1–7 tricks'
              : activePhase === 'playing' && activeTurn === mySeat
                ? activeTrick.length === 0
                  ? activeSpadesBroken
                    ? isBn ? 'আপনার লিড — যেকোনো কার্ড খেলুন' : 'Your lead — play any card'
                    : isBn ? 'আপনার লিড — ♠ ছাড়া অন্য স্যুট খেলুন' : 'Your lead — play any non-Spade suit'
                  : isBn
                    ? `হাইলাইট করা কার্ড থেকে খেলুন (${activeTrick[0].card.suit} ফলো করুন)`
                    : `Tap a highlighted card (follow ${activeTrick[0].card.suit})`
                : statusMsg || (isBn ? 'পার্টনারশিপ ম্যাচ চলছে...' : 'Partnership match in progress...')
          }
        />

        {/* My Hand */}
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
              {isBn ? 'নতুন ফ্রি স্পেডস হাত' : 'Play Free Spades Hand'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
