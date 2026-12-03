import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { Users, UserCheck, Trophy, RotateCcw } from 'lucide-react';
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

function getCallBridgeWinner(trick: { seatIndex: number; card: PlayingCardData }[]): number {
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

function getLegalCards(hand: PlayingCardData[], trick: { seatIndex: number; card: PlayingCardData }[]): PlayingCardData[] {
  if (trick.length === 0) return hand;
  const leadSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  if (sameSuit.length > 0) {
    const spadeCut = trick.some((t) => t.card.suit === '♠') && leadSuit !== '♠';
    if (!spadeCut) {
      const highestLead = Math.max(
        ...trick.filter((t) => t.card.suit === leadSuit).map((t) => rankOrderHighAce(t.card.rank))
      );
      const winners = sameSuit.filter((c) => rankOrderHighAce(c.rank) > highestLead);
      if (winners.length > 0) return winners;
    }
    return sameSuit;
  }
  const spades = hand.filter((c) => c.suit === '♠');
  if (spades.length > 0) {
    const existingSpades = trick.filter((t) => t.card.suit === '♠').map((t) => rankOrderHighAce(t.card.rank));
    if (existingSpades.length > 0) {
      const maxSpade = Math.max(...existingSpades);
      const higherSpades = spades.filter((s) => rankOrderHighAce(s.rank) > maxSpade);
      if (higherSpades.length > 0) return higherSpades;
    }
    return spades;
  }
  return hand;
}

function estimateSmartBid(hand: PlayingCardData[]): number {
  let est = 1;
  hand.forEach((c) => {
    if (c.rank === 'A') est += 1;
    else if (c.rank === 'K') est += 0.7;
    else if (c.suit === '♠' && rankOrderHighAce(c.rank) >= 10) est += 0.8;
  });
  return Math.max(2, Math.min(7, Math.round(est)));
}

export const CallBridgeGame: React.FC<Props> = ({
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

  const [partnershipMode, setPartnershipMode] = useState<boolean>(true);
  const [phase, setPhase] = useState<'idle' | 'bidding' | 'playing' | 'ended'>('idle');
  const [hands, setHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [bids, setBids] = useState<number[]>([-1, -1, -1, -1]);
  const [tricksWon, setTricksWon] = useState<number[]>([0, 0, 0, 0]);
  const [currentTrick, setCurrentTrick] = useState<{ seatIndex: number; card: PlayingCardData }[]>([]);
  const [trickNumber, setTrickNumber] = useState<number>(1);
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [settling, setSettling] = useState<boolean>(false);

  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  botWinRateRef.current = clampBotWinRate(botWinRatePercent);
  const partnershipModeRef = useRef(partnershipMode);
  partnershipModeRef.current = partnershipMode;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mpState = multiplayer?.room.gameState as
    | {
        phase?: 'bidding' | 'playing';
        partnershipMode?: boolean;
        hands?: PlayingCardData[][];
        bids?: number[];
        tricksWon?: number[];
        currentTrick?: { seatIndex: number; card: PlayingCardData }[];
        trickNumber?: number;
        lastEvent?: string;
      }
    | undefined;

  const activePartnership = isMultiplayer ? mpState?.partnershipMode ?? true : partnershipMode;
  const activePhase = isMultiplayer ? mpState?.phase || 'bidding' : phase;
  const activeHands = isMultiplayer ? mpState?.hands || [[], [], [], []] : hands;
  const activeBids = isMultiplayer ? mpState?.bids || [-1, -1, -1, -1] : bids;
  const activeTricks = isMultiplayer ? mpState?.tricksWon || [0, 0, 0, 0] : tricksWon;
  const activeTrick = isMultiplayer ? mpState?.currentTrick || [] : currentTrick;
  const activeTrickNo = isMultiplayer ? mpState?.trickNumber ?? 1 : trickNumber;
  const activeTurn = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;

  const seatLabels = useMemo(
    () =>
      [0, 1, 2, 3].map((idx) => {
        if (isMultiplayer) return multiplayer!.room.seats[idx]?.displayName || `Seat ${idx + 1}`;
        if (idx === 0) return isBn ? 'আপনি' : 'You';
        if (idx === 2 && activePartnership) return isBn ? 'পার্টনার বট' : 'Partner Bot';
        return `${isBn ? 'বট' : 'Bot'} #${idx}`;
      }),
    [activePartnership, isBn, isMultiplayer, multiplayer]
  );

  const calcScore = (bid: number, won: number) => {
    if (won < bid) return -bid;
    return Number((bid + (won - bid) * 0.1).toFixed(1));
  };

  const finishBotGame = useCallback(
    (finalTricks: number[], finalBids: number[], isPartnerMode: boolean) => {
      setPhase('ended');
      if (isPartnerMode) {
        const teamABid = finalBids[0] + finalBids[2];
        const teamAWon = finalTricks[0] + finalTricks[2];
        const teamBBid = finalBids[1] + finalBids[3];
        const teamBWon = finalTricks[1] + finalTricks[3];
        const scoreA = calcScore(teamABid, teamAWon);
        const scoreB = calcScore(teamBBid, teamBWon);

        if (scoreA > scoreB) {
          soundFx.win();
          const mult = Number((2.2 * payoutScale).toFixed(2));
          const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
          setStatusMsg(
            isBn
              ? `২v২ পার্টনারশিপ জয়! (${scoreA} বনাম ${scoreB} স্কোর) — ৳${payout.toFixed(0)} জয়!`
              : `2v2 Partnership Win! (${scoreA} vs ${scoreB}) — Won ৳${payout.toFixed(0)}!`
          );
          setSettling(true);
          void onFinishRound({
            payout,
            score: Math.max(50, Math.round(scoreA * 25)),
            outcome: 'win'
          }).finally(() => {
            if (mountedRef.current) setSettling(false);
          });
        } else {
          soundFx.lose();
          setStatusMsg(
            isBn
              ? `প্রতিপক্ষ টিম জিতেছে (${scoreB} বনাম ${scoreA})।`
              : `Opponents won (${scoreB} vs ${scoreA}).`
          );
          setSettling(true);
          void onFinishRound({ payout: 0, score: Math.max(0, Math.round(scoreA * 10)), outcome: 'loss' }).finally(() => {
            if (mountedRef.current) setSettling(false);
          });
        }
      } else {
        const scores = [0, 1, 2, 3].map((i) => calcScore(finalBids[i], finalTricks[i]));
        const bestScore = Math.max(...scores);
        if (scores[0] >= bestScore) {
          soundFx.win();
          const mult = Number((2.2 * payoutScale).toFixed(2));
          const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
          setStatusMsg(
            isBn
              ? `আপনি সেরা স্কোর (${scores[0]}) নিয়ে জিতেছেন! ৳${payout.toFixed(0)}`
              : `You topped the 4P table (${scores[0]})! Won ৳${payout.toFixed(0)}`
          );
          setSettling(true);
          void onFinishRound({ payout, score: Math.max(50, Math.round(scores[0] * 30)), outcome: 'win' }).finally(() => {
            if (mountedRef.current) setSettling(false);
          });
        } else {
          soundFx.lose();
          setStatusMsg(
            isBn ? `টেবিলের সেরা স্কোর ${bestScore} (আপনি ${scores[0]})।` : `Rival topped with ${bestScore} (yours ${scores[0]}).`
          );
          setSettling(true);
          void onFinishRound({ payout: 0, score: Math.max(0, Math.round(scores[0] * 10)), outcome: 'loss' }).finally(() => {
            if (mountedRef.current) setSettling(false);
          });
        }
      }
    },
    [isBn, onFinishRound, payoutScale, stake]
  );

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const suitOrder: Record<SuitSymbol, number> = { '♠': 0, '♥': 1, '♣': 2, '♦': 3 };
    const handPower = (h: PlayingCardData[]) =>
      h.reduce(
        (s, c) =>
          s +
          (c.suit === '♠' ? 2.5 : 0) +
          (c.rank === 'A' ? 3 : c.rank === 'K' ? 2 : c.rank === 'Q' ? 1 : 0),
        0
      );
    const dealt = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck(true, 'cb'));
      const cand = [0, 1, 2, 3].map((i) =>
        deck
          .slice(i * 13, i * 13 + 13)
          .sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit] || rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank))
      );
      const userEdgeScore = partnershipModeRef.current
        ? handPower(cand[0]) + handPower(cand[2]) - (handPower(cand[1]) + handPower(cand[3]))
        : handPower(cand[0]) - Math.max(handPower(cand[1]), handPower(cand[2]), handPower(cand[3]));
      return { deal: cand, userEdgeScore };
    });
    setHands(dealt);
    setBids([-1, -1, -1, -1]);
    setTricksWon([0, 0, 0, 0]);
    setCurrentTrick([]);
    setTrickNumber(1);
    setTurnSeat(0);
    setPhase('bidding');
    setStatusMsg(
      isBn
        ? '১৩টি তাস ডিল হয়েছে! আপনার কল (Bid) ১–৮ বেছে নিন।'
        : '13 cards dealt! Pick your Call / Bid (1–8).'
    );
  }, [isBn]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [isMultiplayer, startBotMatch]);

  // Bot Trick Play Loop with fresh dependencies
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat];
      if (!botHand || botHand.length === 0) return;
      const legal = getLegalCards(botHand, currentTrick);
      const currentWin = currentTrick.length > 0 ? getCallBridgeWinner(currentTrick) : -1;
      const partnerWinning = partnershipMode && currentWin === (turnSeat + 2) % 4;
      const sorted = [...legal].sort((a, b) => rankOrderHighAce(a.rank) - rankOrderHighAce(b.rank));
      const isRivalBot = partnershipMode ? turnSeat === 1 || turnSeat === 3 : turnSeat !== 0;
      const winRate = botWinRateRef.current;
      const rivalSoftens = isRivalBot && winRate >= 60 && sorted.length > 1 && Math.random() < (winRate - 55) / 65;
      const chosen = partnerWinning || rivalSoftens ? sorted[0] : sorted[sorted.length - 1];

      soundFx.card();
      const nextHands = hands.map((h, i) => (i === turnSeat ? h.filter((c) => c.id !== chosen.id) : h));
      const nextTrick = [...currentTrick, { seatIndex: turnSeat, card: chosen }];

      if (nextTrick.length === 4) {
        const winSeat = getCallBridgeWinner(nextTrick);
        const nextTricks = tricksWon.map((v, i) => (i === winSeat ? v + 1 : v));
        setHands(nextHands);
        setTricksWon(nextTricks);
        setCurrentTrick([]);
        if (trickNumber >= 13) {
          finishBotGame(nextTricks, bids, partnershipMode);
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
    }, 640);
    return () => window.clearTimeout(t);
  }, [bids, currentTrick, finishBotGame, hands, isBn, isMultiplayer, partnershipMode, phase, seatLabels, trickNumber, tricksWon, turnSeat]);

  const handlePlaceBid = async (val: number) => {
    soundFx.click();
    if (isMultiplayer && multiplayer && mpState) {
      const nextBids = activeBids.map((b, i) => (i === mySeat ? val : b));
      multiplayer.room.seats.forEach((s, i) => {
        if (s.isBot && nextBids[i] === -1 && activeHands[i]) {
          nextBids[i] = estimateSmartBid(activeHands[i]);
        }
      });
      const allBid = nextBids.every((b) => b > 0);
      await multiplayer.onSyncMove(
        {
          ...mpState,
          bids: nextBids,
          phase: allBid ? 'playing' : 'bidding',
          lastEvent: `${seatLabels[mySeat]} called ${val}`
        },
        allBid ? 0 : (mySeat + 1) % 4
      );
      return;
    }

    const nextBids = [val, estimateSmartBid(hands[1]), estimateSmartBid(hands[2]), estimateSmartBid(hands[3])];
    setBids(nextBids);
    setPhase('playing');
    setTurnSeat(0);
    setStatusMsg(
      isBn
        ? `সবার কল নির্ধারিত! আপনার কল: ${val}। হাইলাইট করা কার্ড দিয়ে ১ম চাল দিন।`
        : `All calls locked! Your call: ${val}. Play any highlighted card.`
    );
  };

  const handlePlayCard = async (card: PlayingCardData) => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return;
    const myHand = activeHands[mySeat] || [];
    const legal = getLegalCards(myHand, activeTrick);
    if (!legal.some((c) => c.id === card.id)) return;

    soundFx.card();
    const nextHands = activeHands.map((h, i) => (i === mySeat ? h.filter((c) => c.id !== card.id) : h));
    const nextTrick = [...activeTrick, { seatIndex: mySeat, card }];

    if (isMultiplayer && multiplayer && mpState) {
      if (nextTrick.length === 4) {
        const winSeat = getCallBridgeWinner(nextTrick);
        const nextTricks = activeTricks.map((v, i) => (i === winSeat ? v + 1 : v));
        if (activeTrickNo >= 13) {
          const teamAScore = calcScore(activeBids[0] + activeBids[2], nextTricks[0] + nextTricks[2]);
          const teamBScore = calcScore(activeBids[1] + activeBids[3], nextTricks[1] + nextTricks[3]);
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: teamAScore >= teamBScore ? 0 : 1,
            finalGameState: {
              ...mpState,
              hands: nextHands,
              tricksWon: nextTricks,
              currentTrick: [],
              lastEvent: `Completed! Team A ${teamAScore} vs Team B ${teamBScore}`
            },
            note: 'Call Bridge match complete'
          });
        } else {
          await multiplayer.onSyncMove(
            {
              ...mpState,
              hands: nextHands,
              tricksWon: nextTricks,
              currentTrick: [],
              trickNumber: activeTrickNo + 1
            },
            winSeat
          );
        }
      } else {
        await multiplayer.onSyncMove({ ...mpState, hands: nextHands, currentTrick: nextTrick }, (mySeat + 1) % 4);
      }
      return;
    }

    setHands(nextHands);
    if (nextTrick.length === 4) {
      const winSeat = getCallBridgeWinner(nextTrick);
      const nextTricks = tricksWon.map((v, i) => (i === winSeat ? v + 1 : v));
      setTricksWon(nextTricks);
      setCurrentTrick([]);
      if (trickNumber >= 13) finishBotGame(nextTricks, bids, partnershipMode);
      else {
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
      }
    } else {
      setCurrentTrick(nextTrick);
      setTurnSeat((mySeat + 1) % 4);
    }
  };

  const myHand = activeHands[mySeat] || [];
  const legalSet = new Set(getLegalCards(myHand, activeTrick).map((c) => c.id));
  const suggestedBid = useMemo(() => (myHand.length > 0 ? estimateSmartBid(myHand) : 3), [myHand]);
  const teamATricks = activeTricks[0] + activeTricks[2];
  const teamABid = Math.max(0, activeBids[0]) + Math.max(0, activeBids[2]);
  const teamBTricks = activeTricks[1] + activeTricks[3];
  const teamBBid = Math.max(0, activeBids[1]) + Math.max(0, activeBids[3]);
  const mult = Number((2.2 * payoutScale).toFixed(2));
  const cardBySeat = (sIdx: number) => activeTrick.find((p) => p.seatIndex === sIdx)?.card;

  return (
    <CardTableSurface theme="royal_blue">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 font-bold text-base">
            ♠
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'কল ব্রিজ পার্টনারশিপ টেবিল' : 'Call Bridge Live Table'}
            </div>
            <div className="text-[11px] text-sky-200/80">
              {activePartnership
                ? isBn ? '২v২ পার্টনারশিপ · ♠ স্থায়ী ট্রাম্প' : '2v2 Partnership · Spades (♠) Trump'
                : isBn ? '৪ প্লেয়ার সোলো · ♠ স্থায়ী ট্রাম্প' : '4P Solo · Spades (♠) Trump'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          {/* Mode Switch allowed freely during bidding before lock */}
          {!isMultiplayer && activePhase === 'bidding' && (
            <div className="inline-flex rounded-xl bg-black/40 border border-white/15 p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setPartnershipMode(true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  partnershipMode ? 'bg-amber-400 text-slate-950' : 'text-white/80'
                }`}
              >
                <Users className="w-3 h-3" />
                2v2
              </button>
              <button
                type="button"
                onClick={() => setPartnershipMode(false)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  !partnershipMode ? 'bg-amber-400 text-slate-950' : 'text-white/80'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                4P
              </button>
            </div>
          )}

          <CasinoPotBadge label={isBn ? `জয় (${mult}x)` : `Win (${mult}x)`} value={`৳${(stake * mult).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />

          {activePartnership ? (
            <>
              <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/45 text-emerald-200 font-bold">
                {isBn ? 'আমাদের:' : 'Us:'} {teamATricks}/{teamABid}
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-200 font-bold">
                {isBn ? 'প্রতিপক্ষ:' : 'Opp:'} {teamBTricks}/{teamBBid}
              </div>
            </>
          ) : (
            <div className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/15">
              {isBn ? 'হাত:' : 'Tricks:'} {activeTricks[mySeat]}/{Math.max(0, activeBids[mySeat])}
            </div>
          )}
        </div>
      </div>

      {/* Compass Seats + 4-Way Center Trick Stage */}
      <div className="space-y-4">
        <div className="max-w-[230px] mx-auto">
          <TableSeatPod
            name={seatLabels[partnerSeat]}
            subtitle={`${activeTricks[partnerSeat]}/${activeBids[partnerSeat] > 0 ? activeBids[partnerSeat] : '?'}`}
            isPartner={activePartnership}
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
              subtitle={`${activeTricks[westSeat]}/${activeBids[westSeat] > 0 ? activeBids[westSeat] : '?'}`}
              isTurn={activeTurn === westSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[westSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[westSeat]?.length ?? 0}
            />
          </div>

          {/* Center Trick Felt */}
          <div className="sm:col-span-6 p-4 rounded-3xl bg-black/30 border border-amber-300/25 min-h-[165px] flex flex-col items-center justify-center gap-2.5">
            {activePhase === 'bidding' ? (
              <div className="text-center space-y-3">
                <div className="text-xs font-bold text-amber-200 flex items-center justify-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  {isBn
                    ? `আপনার কল (Bid) বেছে নিন · পরামর্শ: ${suggestedBid}`
                    : `Choose Your Call (1–8) · Suggested: ${suggestedBid}`}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((b) => {
                    const isRec = b === suggestedBid;
                    return (
                      <button
                        key={b}
                        type="button"
                        disabled={activeTurn !== mySeat}
                        onClick={() => void handlePlaceBid(b)}
                        className={`w-10 h-10 rounded-xl font-extrabold text-sm cursor-pointer transition-transform active:scale-95 disabled:opacity-40 ${
                          isRec
                            ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-white shadow-lg'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="w-full space-y-2">
                <div className="text-[11px] font-mono text-center text-sky-200/85 tabular-nums">
                  {isBn ? `হাত #${activeTrickNo} / ১৩` : `Trick #${activeTrickNo} / 13`}
                </div>
                <div className="grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center max-w-[230px] mx-auto min-h-[120px]">
                  <div className="col-start-2 row-start-1">
                    {cardBySeat(partnerSeat) ? <PlayingCard card={cardBySeat(partnerSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-1 row-start-2">
                    {cardBySeat(westSeat) ? <PlayingCard card={cardBySeat(westSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                  </div>
                  <div className="col-start-2 row-start-2 text-xs font-bold text-amber-300/70">♠</div>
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
              subtitle={`${activeTricks[eastSeat]}/${activeBids[eastSeat] > 0 ? activeBids[eastSeat] : '?'}`}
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
            activePhase === 'bidding'
              ? isBn
                ? `সবুজ হাইলাইট করা কল (${suggestedBid}) আপনার কার্ডের জন্য সেরা হতে পারে`
                : `Green highlighted call (${suggestedBid}) is suggested for your hand`
              : activePhase === 'playing' && activeTurn === mySeat
                ? isBn
                  ? 'উদ্ভাসিত (Highlighted) বৈধ কার্ডগুলোর যেকোনো একটিতে ট্যাপ করুন'
                  : 'Tap any highlighted legal card to play'
                : statusMsg || (isBn ? 'প্রতিপক্ষ চাল দিচ্ছে...' : 'Waiting for opponent...')
          }
        />

        {/* My 13-Card Hand */}
        <div className="flex flex-wrap justify-center gap-1.5 pt-2 border-t border-white/15">
          {myHand.map((card, idx) => {
            const isLegal = activePhase === 'playing' && activeTurn === mySeat && legalSet.has(card.id);
            return (
              <PlayingCard
                key={`${card.id || idx}_${card.rank}_${card.suit}`}
                card={card}
                size="sm"
                highlighted={isLegal}
                disabled={activePhase !== 'playing' || activeTurn !== mySeat || !legalSet.has(card.id)}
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
              {isBn ? 'আবার ফ্রি খেলুন' : 'Play Free Round'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
