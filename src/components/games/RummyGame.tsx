import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { Layers, Sparkles, ArrowDownToLine, RefreshCw, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  createStandardDeck,
  PlayingCard,
  PlayingCardData,
  rankOrderLowAce,
  shuffleCardList,
  SuitSymbol,
  TableSeatPod
} from './PlayingCard';
import { GameBalanceBadge } from './GameBalanceBadge';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

const RANK_PTS: Record<string, number> = {
  A: 10,
  K: 10,
  Q: 10,
  J: 10,
  '10': 10,
  '9': 9,
  '8': 8,
  '7': 7,
  '6': 6,
  '5': 5,
  '4': 4,
  '3': 3,
  '2': 2
};

function cardDeadwood(card: PlayingCardData, wildRank: string): number {
  if (card.rank === wildRank) return 0;
  return RANK_PTS[card.rank] ?? 5;
}

function isPureSequence(cards: PlayingCardData[]): boolean {
  if (cards.length < 3) return false;
  const suit = cards[0].suit;
  if (!cards.every((c) => c.suit === suit)) return false;
  const nums = cards.map((c) => rankOrderLowAce(c.rank)).sort((a, b) => a - b);
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] !== nums[i - 1] + 1) return false;
  }
  return true;
}

function analyzeRummyHand(
  hand: PlayingCardData[],
  wildRank: string
): { groups: { cards: PlayingCardData[]; kind: 'pure' | 'impure' | 'set' | 'deadwood' }[]; pureCount: number; deadwood: number } {
  const remaining = [...hand];
  const groups: { cards: PlayingCardData[]; kind: 'pure' | 'impure' | 'set' | 'deadwood' }[] = [];

  const extractPureRuns = () => {
    const suits: SuitSymbol[] = ['♠', '♥', '♦', '♣'];
    for (const s of suits) {
      let changed = true;
      while (changed) {
        changed = false;
        const suitCards = remaining
          .filter((c) => c.suit === s)
          .sort((a, b) => rankOrderLowAce(a.rank) - rankOrderLowAce(b.rank));
        for (let i = 0; i <= suitCards.length - 3; i++) {
          const run: PlayingCardData[] = [suitCards[i]];
          for (let j = i + 1; j < suitCards.length; j++) {
            const diff = rankOrderLowAce(suitCards[j].rank) - rankOrderLowAce(run[run.length - 1].rank);
            if (diff === 1) run.push(suitCards[j]);
            else if (diff > 1) break;
          }
          if (run.length >= 3) {
            const chosen = run.slice(0, Math.min(run.length, 4));
            groups.push({ cards: chosen, kind: 'pure' });
            chosen.forEach((c) => {
              const idx = remaining.findIndex((r) => r === c);
              if (idx >= 0) remaining.splice(idx, 1);
            });
            changed = true;
            break;
          }
        }
      }
    }
  };

  const extractSets = () => {
    const rankBuckets: Record<string, PlayingCardData[]> = {};
    remaining.forEach((c) => {
      if (c.rank === wildRank) return;
      if (!rankBuckets[c.rank]) rankBuckets[c.rank] = [];
      if (!rankBuckets[c.rank].some((x) => x.suit === c.suit)) {
        rankBuckets[c.rank].push(c);
      }
    });
    for (const rank of Object.keys(rankBuckets)) {
      if (rankBuckets[rank].length >= 3) {
        const chosen = rankBuckets[rank].slice(0, 4);
        groups.push({ cards: chosen, kind: 'set' });
        chosen.forEach((c) => {
          const idx = remaining.findIndex((r) => r === c);
          if (idx >= 0) remaining.splice(idx, 1);
        });
      }
    }
  };

  extractPureRuns();
  extractSets();

  let wilds = remaining.filter((c) => c.rank === wildRank);
  if (wilds.length > 0) {
    const suits: SuitSymbol[] = ['♠', '♥', '♦', '♣'];
    for (const s of suits) {
      const sc = remaining
        .filter((c) => c.suit === s && c.rank !== wildRank)
        .sort((a, b) => rankOrderLowAce(a.rank) - rankOrderLowAce(b.rank));
      for (let i = 0; i < sc.length - 1; i++) {
        const gap = rankOrderLowAce(sc[i + 1].rank) - rankOrderLowAce(sc[i].rank) - 1;
        if (gap === 1 && wilds.length >= 1) {
          const meld = [sc[i], sc[i + 1], wilds[0]];
          groups.push({ cards: meld, kind: 'impure' });
          meld.forEach((c) => {
            const idx = remaining.findIndex((r) => r === c);
            if (idx >= 0) remaining.splice(idx, 1);
          });
          wilds = remaining.filter((c) => c.rank === wildRank);
          break;
        }
      }
    }
  }

  const pureCount = groups.filter((g) => g.kind === 'pure').length;
  const deadwood = remaining.reduce((acc, c) => acc + cardDeadwood(c, wildRank), 0);
  if (remaining.length > 0) {
    groups.push({ cards: remaining, kind: 'deadwood' });
  }
  return { groups, pureCount, deadwood };
}

export const RummyGame: React.FC<Props> = ({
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
  const isMultiplayer = Boolean(multiplayer);
  const mySeat = multiplayer ? multiplayer.mySeatIndex : 0;

  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [deck, setDeck] = useState<PlayingCardData[]>([]);
  const [discardPile, setDiscardPile] = useState<PlayingCardData[]>([]);
  const [hands, setHands] = useState<PlayingCardData[][]>([]);
  const [wildRank, setWildRank] = useState<string>('7');
  const [hasDrawn, setHasDrawn] = useState<boolean>(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [autoSortView, setAutoSortView] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [turnSeat, setTurnSeat] = useState<number>(0);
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

  const playerCount = isMultiplayer ? multiplayer!.room.seats.length : Math.max(2, Math.min(4, botPlayerCount));

  const mpState = multiplayer?.room.gameState as
    | {
        deck?: PlayingCardData[];
        discardPile?: PlayingCardData[];
        hands?: PlayingCardData[][];
        wildRank?: string;
        hasDrawn?: boolean;
        lastEvent?: string;
      }
    | undefined;

  const activeHands = isMultiplayer ? mpState?.hands || [] : hands;
  const activeDiscard = isMultiplayer ? mpState?.discardPile || [] : discardPile;
  const activeDeck = isMultiplayer ? mpState?.deck || [] : deck;
  const activeWild = isMultiplayer ? mpState?.wildRank || '7' : wildRank;
  const activeHasDrawn = isMultiplayer ? Boolean(mpState?.hasDrawn) : hasDrawn;
  const activeTurn = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;
  const rawMyHand = activeHands[mySeat] || [];

  const myHand = useMemo(() => {
    if (!autoSortView) return rawMyHand;
    const suitOrd: Record<SuitSymbol, number> = { '♠': 0, '♥': 1, '♣': 2, '♦': 3 };
    return [...rawMyHand].sort(
      (a, b) => suitOrd[a.suit] - suitOrd[b.suit] || rankOrderLowAce(a.rank) - rankOrderLowAce(b.rank)
    );
  }, [autoSortView, rawMyHand]);

  const analysis = useMemo(() => analyzeRummyHand(myHand, activeWild), [myHand, activeWild]);

  // Quick helper: if there's an obvious deadwood card, check if declare is already possible!
  const canDeclareNow = useMemo(() => {
    if (activeTurn !== mySeat || !rawMyHand.length) return false;
    const selectedIdx = selectedCardId ? rawMyHand.findIndex((c, i) => (c.id || String(i)) === selectedCardId) : -1;
    const handToEval =
      activeHasDrawn && selectedIdx >= 0 ? rawMyHand.filter((_, i) => i !== selectedIdx) : rawMyHand;
    const res = analyzeRummyHand(handToEval, activeWild);
    return res.pureCount >= 1 && res.deadwood <= 12;
  }, [activeHasDrawn, activeTurn, activeWild, mySeat, rawMyHand, selectedCardId]);

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const { dealt, wild, firstOpen, remainingDeck } = pickCalibratedDeal(botWinRateRef.current, () => {
      const doubleDeck = shuffleCardList([
        ...createStandardDeck(true, 'r1'),
        ...createStandardDeck(true, 'r2')
      ]);
      let cursor = 0;
      const candDealt: PlayingCardData[][] = [];
      for (let i = 0; i < playerCount; i++) {
        candDealt.push(doubleDeck.slice(cursor, cursor + 13));
        cursor += 13;
      }
      const candWild = doubleDeck[cursor++].rank;
      const candFirstOpen = doubleDeck[cursor++];
      const evalSeat = (h: PlayingCardData[]) => {
        const res = analyzeRummyHand(h, candWild);
        return res.pureCount * 140 - res.deadwood;
      };
      const userScore = evalSeat(candDealt[0]);
      const bestBotScore = Math.max(...candDealt.slice(1).map(evalSeat));
      return {
        deal: {
          dealt: candDealt,
          wild: candWild,
          firstOpen: candFirstOpen,
          remainingDeck: doubleDeck.slice(cursor)
        },
        userEdgeScore: userScore - bestBotScore
      };
    });
    setHands(dealt);
    setWildRank(wild);
    setDiscardPile([firstOpen]);
    setDeck(remainingDeck);
    setTurnSeat(0);
    setHasDrawn(false);
    setSelectedCardId(null);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? `১৩-কার্ড রামি শুরু! জোকার: ${wild}। ডেক থেকে ১টি কার্ড টানুন।`
        : `13-Card Rummy! Wild Joker: ${wild}. Draw 1 card from Stock or Open Pile.`
    );
  }, [isBn, playerCount]);

  // Auto-deal on entry in bot mode
  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [botPlayerCount, isMultiplayer, startBotMatch]);

  // Bot turns loop with fresh deps
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const nextHands = hands.map((h) => [...h]);
      let nextDeck = [...deck];
      const nextDiscard = [...discardPile];
      const botHand = nextHands[turnSeat];
      if (!botHand) return;

      const topDiscard = nextDiscard[nextDiscard.length - 1];
      const curAnalysis = analyzeRummyHand(botHand, wildRank);
      const winRate = botWinRateRef.current;
      let drawn: PlayingCardData | undefined;

      if (topDiscard) {
        const testWithDiscard = analyzeRummyHand([...botHand, topDiscard], wildRank);
        const allowSmartDiscardTake = winRate <= 55 || Math.random() > (winRate - 50) / 70;
        if (allowSmartDiscardTake && testWithDiscard.deadwood < curAnalysis.deadwood) {
          drawn = nextDiscard.pop();
        }
      }
      if (!drawn) {
        if (nextDeck.length === 0 && nextDiscard.length > 1) {
          const top = nextDiscard.pop()!;
          nextDeck = shuffleCardList(nextDiscard);
          nextDiscard.length = 0;
          nextDiscard.push(top);
        }
        drawn = nextDeck.pop();
      }
      if (drawn) botHand.push(drawn);

      const afterDraw = analyzeRummyHand(botHand, wildRank);
      const maxBotDeclareDeadwood = winRate >= 85 ? 2 : 8;
      if (afterDraw.pureCount >= 1 && afterDraw.deadwood <= maxBotDeclareDeadwood) {
        let worstIdx = 0;
        let maxPts = -1;
        botHand.forEach((c, idx) => {
          const p = cardDeadwood(c, wildRank);
          if (p > maxPts) {
            maxPts = p;
            worstIdx = idx;
          }
        });
        const discarded = botHand.splice(worstIdx, 1)[0];
        if (discarded) nextDiscard.push(discarded);
        setHands(nextHands);
        setDeck(nextDeck);
        setDiscardPile(nextDiscard);
        setPhase('ended');
        soundFx.lose();
        const myDeadwood = analyzeRummyHand(nextHands[0], wildRank).deadwood;
        setStatusMsg(
          isBn
            ? `বট #${turnSeat} রামি ডিক্লেয়ার করেছে! আপনার ডেডউড: ${myDeadwood} পয়েন্ট।`
            : `Bot #${turnSeat} declared Rummy! Your deadwood: ${myDeadwood} pts.`
        );
        setSettling(true);
        void onFinishRound({
          payout: 0,
          score: Math.max(0, 100 - myDeadwood),
          outcome: 'loss'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
        return;
      }

      let dropIdx = 0;
      if (winRate >= 70 && Math.random() < (winRate - 60) / 75) {
        dropIdx = Math.floor(Math.random() * botHand.length);
      } else {
        let highest = -1;
        botHand.forEach((c, idx) => {
          const pts = cardDeadwood(c, wildRank);
          if (pts > highest) {
            highest = pts;
            dropIdx = idx;
          }
        });
      }
      const dropped = botHand.splice(dropIdx, 1)[0];
      if (dropped) nextDiscard.push(dropped);

      const nextTurn = (turnSeat + 1) % playerCount;
      setHands(nextHands);
      setDeck(nextDeck);
      setDiscardPile(nextDiscard);
      setTurnSeat(nextTurn);
      setStatusMsg(
        nextTurn === 0
          ? isBn
            ? `বট #${turnSeat} ${dropped?.rank}${dropped?.suit} ফেলেছে। এবার আপনার চাল — ডেক থেকে কার্ড টানুন!`
            : `Bot #${turnSeat} discarded ${dropped?.rank}${dropped?.suit}. Draw 1 card!`
          : isBn
            ? `বট #${turnSeat} চাল দিয়েছে...`
            : `Bot #${turnSeat} played...`
      );
    }, 820);
    return () => window.clearTimeout(t);
  }, [deck, discardPile, hands, isBn, isMultiplayer, onFinishRound, phase, playerCount, turnSeat, wildRank]);

  const handleDraw = async (source: 'stock' | 'discard') => {
    if (activeTurn !== mySeat || activeHasDrawn) return;
    if (source === 'stock' && activeDeck.length === 0) return;
    if (source === 'discard' && activeDiscard.length === 0) return;

    soundFx.card();
    const nextDeck = [...activeDeck];
    const nextDiscard = [...activeDiscard];
    const card = source === 'stock' ? nextDeck.pop()! : nextDiscard.pop()!;
    const nextHands = activeHands.map((h, idx) => (idx === mySeat ? [...h, card] : [...h]));

    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          deck: nextDeck,
          discardPile: nextDiscard,
          hands: nextHands,
          hasDrawn: true,
          lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} drew a card`
        },
        mySeat
      );
    } else {
      setDeck(nextDeck);
      setDiscardPile(nextDiscard);
      setHands(nextHands);
      setHasDrawn(true);
      setSelectedCardId(card.id || null);
      setStatusMsg(
        isBn
          ? `${card.rank}${card.suit} টেনেছেন! এবার যেকোনো অপ্রয়োজনীয় কার্ডে ট্যাপ করে ফেলুন।`
          : `Drew ${card.rank}${card.suit}! Tap any unwanted card to Drop it.`
      );
    }
  };

  const handleDiscard = async (overrideKey?: string) => {
    const keyToDrop = overrideKey ?? selectedCardId;
    if (activeTurn !== mySeat || !activeHasDrawn || !keyToDrop) return;

    const rawIdx = rawMyHand.findIndex((c, i) => (c.id || String(i)) === keyToDrop);
    if (rawIdx < 0) return;
    const card = rawMyHand[rawIdx];

    soundFx.chip();
    const nextHands = activeHands.map((h, idx) =>
      idx === mySeat ? h.filter((_, i) => i !== rawIdx) : [...h]
    );
    const nextDiscard = [...activeDiscard, card];
    const nextTurn = (mySeat + 1) % playerCount;
    setSelectedCardId(null);

    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          deck: activeDeck,
          discardPile: nextDiscard,
          hands: nextHands,
          hasDrawn: false,
          lastEvent: `Discarded ${card.rank}${card.suit}`
        },
        nextTurn
      );
    } else {
      setHands(nextHands);
      setDiscardPile(nextDiscard);
      setHasDrawn(false);
      setTurnSeat(nextTurn);
    }
  };

  const handleDeclare = async () => {
    if (activeTurn !== mySeat) return;
    const selIdx = selectedCardId ? rawMyHand.findIndex((c, i) => (c.id || String(i)) === selectedCardId) : -1;
    const handToEval =
      activeHasDrawn && selIdx >= 0 ? rawMyHand.filter((_, i) => i !== selIdx) : rawMyHand;
    const evalRes = analyzeRummyHand(handToEval, activeWild);
    const validDeclare = evalRes.pureCount >= 1 && evalRes.deadwood <= 12;

    if (!validDeclare) {
      soundFx.lose();
      setStatusMsg(
        isBn
          ? `এখনও ডিক্লেয়ার প্রস্তুত নয়! অন্তত ১টি পিওর সিকোয়েন্স ও ডেডউড ≤ ১২ প্রয়োজন (বর্তমান: ${evalRes.deadwood})।`
          : `Not ready yet! Need 1+ Pure Sequence & deadwood ≤ 12 (current: ${evalRes.deadwood}).`
      );
      return;
    }

    if (isMultiplayer && multiplayer) {
      soundFx.win();
      await multiplayer.onCompleteRoom({
        winnerSeatIndex: mySeat,
        finalGameState: {
          ...mpState,
          lastEvent: 'Valid Rummy Declaration!'
        },
        note: `Rummy win (deadwood ${evalRes.deadwood})`
      });
      return;
    }

    setPhase('ended');
    soundFx.win();
    const mult = Number(((playerCount === 2 ? 2.0 : playerCount === 3 ? 2.2 : 2.4) * payoutScale).toFixed(2));
    const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
    setStatusMsg(
      isBn
        ? `অভিনন্দন! নিখুঁত রামি ডিক্লেয়ার! জয়: ৳${payout.toFixed(0)} (${mult}x)`
        : `Perfect Rummy Declaration! Won ৳${payout.toFixed(0)} (${mult}x)`
    );
    setSettling(true);
    try {
      await onFinishRound({
        payout,
        score: Math.max(100, 320 - evalRes.deadwood * 5),
        outcome: 'win'
      });
    } finally {
      if (mountedRef.current) setSettling(false);
    }
  };

  const topDiscardCard = activeDiscard[activeDiscard.length - 1];
  const isMyTurn = activeTurn === mySeat && (isMultiplayer || phase === 'playing');
  const opponents = Array.from({ length: playerCount }, (_, i) => i).filter((i) => i !== mySeat);

  const selectedCardObj = selectedCardId
    ? myHand.find((c, i) => (c.id || String(i)) === selectedCardId)
    : undefined;

  const multNum = Number(((playerCount === 2 ? 2.0 : playerCount === 3 ? 2.2 : 2.4) * payoutScale).toFixed(2));

  return (
    <CardTableSurface theme="emerald">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold tracking-tight leading-tight">
              {isBn ? '১৩-কার্ড রামি রয়্যাল টেবিল' : '13-Card Rummy Felt Table'}
            </div>
            <div className="text-[11px] text-emerald-100/80">
              {isBn
                ? `${playerCount} প্লেয়ার · ওয়াইল্ড জোকার: ${activeWild}`
                : `${playerCount} Players · Wild Joker: ${activeWild}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <CasinoPotBadge label={isBn ? `সম্ভাব্য জয় (${multNum}x)` : `Win (${multNum}x)`} value={`৳${(stake * multNum).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <div className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/15">
            {isBn ? 'ডেডউড:' : 'Pts:'}{' '}
            <span className={analysis.deadwood <= 12 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
              {analysis.deadwood}
            </span>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/15">
            {isBn ? 'পিওর:' : 'Pure:'}{' '}
            <span className={analysis.pureCount >= 1 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
              {analysis.pureCount}
            </span>
          </div>
        </div>
      </div>

      {/* Opponents Around Top Arc */}
      <div className={`grid gap-2.5 mb-4 ${opponents.length === 1 ? 'grid-cols-1 max-w-xs mx-auto' : opponents.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {opponents.map((idx) => {
          const seatName = isMultiplayer
            ? multiplayer?.room.seats[idx]?.displayName || `Seat ${idx + 1}`
            : `${isBn ? 'বট' : 'Player'} #${idx}`;
          const isTurn = activeTurn === idx && (isMultiplayer || phase === 'playing');
          return (
            <TableSeatPod
              key={idx}
              name={seatName}
              subtitle={isBn ? `${activeHands[idx]?.length ?? 13} তাস` : `${activeHands[idx]?.length ?? 13} cards`}
              isTurn={isTurn}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[idx]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[idx]?.length ?? 13}
            />
          );
        })}
      </div>

      {/* Center Stock & Open Discard Felt Well */}
      <div className="my-3 p-4 rounded-3xl bg-black/30 border border-amber-300/20 flex flex-wrap items-center justify-center gap-6 sm:gap-8">
        <div className="flex flex-col items-center gap-1.5">
          <PlayingCard
            hidden
            backTheme="crimson"
            size="md"
            highlighted={isMyTurn && !activeHasDrawn}
            disabled={!isMyTurn || activeHasDrawn}
            onClick={() => handleDraw('stock')}
            badge={isMyTurn && !activeHasDrawn ? (isBn ? 'টানুন' : 'Draw') : undefined}
          />
          <span className="text-[11px] font-semibold text-emerald-100 tabular-nums">
            {isBn ? `বদ্ধ ডেক (${activeDeck.length})` : `Stock (${activeDeck.length})`}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          {topDiscardCard ? (
            <PlayingCard
              card={topDiscardCard}
              size="md"
              highlighted={isMyTurn && !activeHasDrawn}
              disabled={!isMyTurn || activeHasDrawn}
              onClick={() => handleDraw('discard')}
              badge={isMyTurn && !activeHasDrawn ? (isBn ? 'নিন' : 'Take') : undefined}
            />
          ) : (
            <div className="w-[76px] h-28 rounded-xl border-2 border-dashed border-white/25 flex items-center justify-center text-[11px] text-white/50">
              Empty
            </div>
          )}
          <span className="text-[11px] font-semibold text-emerald-100">
            {isBn ? 'খোলা কার্ড' : 'Open Discard'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1 px-4 py-3 rounded-2xl bg-amber-400/15 border border-amber-300/35">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <div className="text-[10px] uppercase tracking-wider text-amber-200 font-semibold">
            {isBn ? 'ওয়াইল্ড জোকার' : 'Wild Joker'}
          </div>
          <div className="font-mono text-2xl font-extrabold text-amber-300">{activeWild}</div>
        </div>
      </div>

      {/* Clear 2-Step Next-Action Guide */}
      <div className="mb-3">
        <ActionGuideBanner
          isMyTurn={isMyTurn}
          text={
            isMyTurn
              ? !activeHasDrawn
                ? isBn
                  ? 'ধাপ ১: ওপর থেকে বদ্ধ ডেক অথবা খোলা কার্ডে ট্যাপ করে ১টি তাস নিন।'
                  : 'Step 1: Tap Stock or Open Discard above to draw 1 card.'
                : isBn
                  ? 'ধাপ ২: হাত থেকে অপ্রয়োজনীয় ১টি কার্ডে ট্যাপ করে "ফেলুন" চাপুন (অথবা Declare)।'
                  : 'Step 2: Tap any unwanted card below and Drop it (or Declare if ready).'
              : statusMsg || (isBn ? 'অন্য প্লেয়ারের চাল চলছে...' : 'Waiting for opponent...')
          }
        />
      </div>

      {/* Auto-Detected Meld Summary Chips */}
      {analysis.groups.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5 justify-center">
          {analysis.groups.map((grp, gIdx) => {
            const labelMap = {
              pure: isBn ? 'পিওর সিকোয়েন্স ✓' : 'Pure Seq ✓',
              impure: isBn ? 'জোকার সেট ✓' : 'Impure ✓',
              set: isBn ? 'সেট ✓' : 'Set ✓',
              deadwood: isBn ? `অমিল (${analysis.deadwood} পয়েন্ট)` : `Unmatched (${analysis.deadwood} pts)`
            };
            const borderCls =
              grp.kind === 'pure'
                ? 'border-emerald-400/70 bg-emerald-950/60 text-emerald-200'
                : grp.kind === 'deadwood'
                  ? 'border-rose-400/40 bg-rose-950/40 text-rose-200'
                  : 'border-sky-400/50 bg-sky-950/45 text-sky-200';
            return (
              <div key={gIdx} className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${borderCls}`}>
                {labelMap[grp.kind]} · {grp.cards.map((c) => `${c.rank}${c.suit}`).join(' ')}
              </div>
            );
          })}
        </div>
      )}

      {/* Player Hand & Quick Controls */}
      <div className="pt-3 border-t border-white/15 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          {myHand.map((card, idx) => {
            const cardKey = card.id || String(idx);
            const isSel = selectedCardId === cardKey;
            return (
              <PlayingCard
                key={`${cardKey}_${card.rank}_${card.suit}`}
                card={card}
                size="sm"
                selected={isSel}
                badge={card.rank === activeWild ? 'JOKER' : undefined}
                onClick={() => setSelectedCardId(isSel ? null : cardKey)}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              soundFx.click();
              setAutoSortView((v) => !v);
            }}
            className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {autoSortView
              ? isBn ? 'স্যুটে সাজানো (✓)' : 'Sorted by Suit (✓)'
              : isBn ? 'স্যুট অনুযায়ী সাজান' : 'Sort Suit'}
          </button>

          <button
            type="button"
            disabled={!isMyTurn || !activeHasDrawn || !selectedCardId}
            onClick={() => void handleDiscard()}
            className="min-h-[42px] px-5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
          >
            <ArrowDownToLine className="w-4 h-4" />
            {selectedCardObj
              ? isBn
                ? `${selectedCardObj.rank}${selectedCardObj.suit} ফেলুন`
                : `Drop ${selectedCardObj.rank}${selectedCardObj.suit}`
              : isBn
                ? 'কার্ড বেছে ফেলুন'
                : 'Drop Card'}
          </button>

          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => void handleDeclare()}
            className={`min-h-[42px] px-5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-lg cursor-pointer transition-all ${
              canDeclareNow
                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 ring-2 ring-emerald-200'
                : 'bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {canDeclareNow
              ? isBn ? 'ডিক্লেয়ার করে জিতুন!' : 'Declare & Win!'
              : isBn ? 'রামি ডিক্লেয়ার' : 'Declare Rummy'}
          </button>
        </div>
      </div>

      {!isMultiplayer && phase === 'ended' && stake === 0 && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            disabled={settling}
            onClick={startBotMatch}
            className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {isBn ? 'নতুন ফ্রি রাউন্ড খেলুন' : 'Play Free Round'}
          </button>
        </div>
      )}
    </CardTableSurface>
  );
};
