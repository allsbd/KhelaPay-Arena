import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, decideUserFavor, getWinRateBias, pickCalibratedDeal } from '../../utils/botWinRate';
import { Bot, Flag, RotateCcw, Sparkles, Trophy, Users } from 'lucide-react';
import { calcHandTotal, createShuffledDeck, MultiplayerCard } from '../../utils/multiplayerGameInit';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  PlayingCard,
  SuitSymbol,
  TableSeatPod
} from './PlayingCard';
import { GameBalanceBadge } from './GameBalanceBadge';

type Card = MultiplayerCard;

interface SeatHand {
  seatIndex: number;
  cards: Card[];
  total: number;
  status: 'active' | 'stood' | 'busted' | 'blackjack';
}

interface Cards21GameProps {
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
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

function findNextActiveSeat(hands: SeatHand[], current: number, forfeitedSet: Set<number>): number {
  const n = hands.length;
  for (let off = 1; off <= n; off++) {
    const cand = (current + off) % n;
    if (!forfeitedSet.has(cand) && hands[cand]?.status === 'active') {
      return cand;
    }
  }
  return -1;
}

function resolveTableWinner(hands: SeatHand[], forfeitedSet: Set<number>): number {
  const candidates = hands.filter((h) => !forfeitedSet.has(h.seatIndex));
  const pool = candidates.length > 0 ? candidates : hands;

  const valid = pool.filter((h) => h.total <= 21);
  if (valid.length > 0) {
    valid.sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      const aNat = a.status === 'blackjack' ? 1 : 0;
      const bNat = b.status === 'blackjack' ? 1 : 0;
      if (bNat !== aNat) return bNat - aNat;
      if (a.cards.length !== b.cards.length) return a.cards.length - b.cards.length;
      return a.seatIndex - b.seatIndex;
    });
    return valid[0].seatIndex;
  }

  const sortedBusts = [...pool].sort((a, b) => a.total - b.total || a.seatIndex - b.seatIndex);
  return sortedBusts[0]?.seatIndex ?? 0;
}

export const Cards21Game: React.FC<Cards21GameProps> = ({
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
  const isTableMode = isMp || botPlayerCount >= 2;
  const seatCount = isMp ? mpRoom!.seats.length : Math.max(1, Math.min(4, botPlayerCount));

  // ---------------- CLASSIC 1vDEALER STATE ----------------
  const [phase, setPhase] = useState<'READY' | 'PLAYER_TURN' | 'DEALER_TURN' | 'SETTLED'>('READY');
  const [deck, setDeck] = useState<Card[]>([]);
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [message, setMessage] = useState<string>('');
  const [lastOutcome, setLastOutcome] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [lastPayout, setLastPayout] = useState<number>(0);

  // ---------------- MULTI-BOT TABLE STATE (2-4P) ----------------
  const [tablePhase, setTablePhase] = useState<'READY' | 'PLAYING' | 'SETTLED'>('READY');
  const [tableDeck, setTableDeck] = useState<Card[]>([]);
  const [tableHands, setTableHands] = useState<SeatHand[]>([]);
  const [tableTurnSeat, setTableTurnSeat] = useState<number>(0);
  const [tableWinnerSeat, setTableWinnerSeat] = useState<number | null>(null);

  const [busy, setBusy] = useState(false);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  botWinRateRef.current = clampBotWinRate(botWinRatePercent);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const mpState = (mpRoom?.gameState || {}) as {
    deck?: Card[];
    hands?: SeatHand[];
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

  const activeTableHands: SeatHand[] = isMp ? (mpState.hands || []) : tableHands;
  const activeTableDeck: Card[] = isMp ? (mpState.deck || []) : tableDeck;
  const activeTableTurn = isMp ? mpRoom!.turnSeat : tableTurnSeat;
  const mySeat = isMp ? multiplayer!.mySeatIndex : 0;

  const botTableMult = Number(((seatCount === 2 ? 2.0 : seatCount === 3 ? 2.75 : 3.5) * payoutScale).toFixed(2));

  const getSeatLabel = useCallback(
    (sIdx: number) => {
      if (isMp && mpRoom) {
        const s = mpRoom.seats[sIdx];
        if (!s) return `P${sIdx + 1}`;
        if (s.uid === multiplayer?.currentUid) return isBn ? 'আপনি' : 'You';
        return s.isBot ? `Bot ${sIdx + 1}` : `@${s.username}`;
      }
      if (sIdx === 0) return isBn ? 'আপনি' : 'You';
      return isBn ? `প্লেয়ার বট ${sIdx}` : `Bot ${sIdx}`;
    },
    [isBn, isMp, mpRoom, multiplayer?.currentUid]
  );

  // ---------------- CLASSIC 1vDEALER HANDLERS ----------------
  const settleSolo = useCallback(
    async (
      pHand: Card[],
      dHand: Card[],
      outcome: 'win' | 'loss' | 'draw',
      isNatural: boolean,
      note: string
    ) => {
      if (!mountedRef.current) return;
      setPhase('SETTLED');
      setLastOutcome(outcome);
      setMessage(note);
      const pTotal = calcHandTotal(pHand);
      const winMult = Number((2 * payoutScale).toFixed(2));
      const natMult = Number((2.5 * payoutScale).toFixed(2));
      const payout =
        outcome === 'win'
          ? Number((stake * (isNatural ? natMult : winMult)).toFixed(2))
          : outcome === 'draw'
            ? stake
            : 0;
      setLastPayout(payout);

      if (outcome === 'win') soundFx.win();
      else if (outcome === 'loss') soundFx.lose();
      else soundFx.card();

      const score = outcome === 'win' ? pTotal * 50 + (isNatural ? 300 : 100) : outcome === 'draw' ? pTotal * 20 : pTotal * 10;
      setBusy(true);
      try {
        await onFinishRound({ payout, score, outcome });
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [onFinishRound, payoutScale, stake]
  );

  const startSoloDeal = useCallback(() => {
    soundFx.card();
    const score21Opening = (total: number) => {
      if (total === 21) return 32;
      if (total === 20) return 27;
      if (total === 19) return 23;
      if (total === 18) return 19;
      if (total === 11 || total === 10) return 18;
      if (total === 17) return 15;
      if (total <= 9) return 14;
      return 10 - (16 - total) * 0.6;
    };
    const { pHand, dHand, rest } = pickCalibratedDeal(botWinRateRef.current, () => {
      const fresh = createShuffledDeck();
      const ph = [fresh[0], fresh[2]];
      const dh = [fresh[1], fresh[3]];
      const rem = fresh.slice(4);
      const pEdge = score21Opening(calcHandTotal(ph)) - score21Opening(calcHandTotal(dh));
      return { deal: { pHand: ph, dHand: dh, rest: rem }, userEdgeScore: pEdge };
    });
    setDeck(rest);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setLastOutcome(null);
    setLastPayout(0);

    const pTotal = calcHandTotal(pHand);
    const dTotal = calcHandTotal(dHand);
    if (pTotal === 21 && dTotal === 21) {
      setPhase('DEALER_TURN');
      setMessage(isBn ? 'দুই দিকেই ২১! যাচাই হচ্ছে...' : 'Double 21! Resolving push...');
      timerRef.current = window.setTimeout(() => {
        void settleSolo(pHand, dHand, 'draw', false, isBn ? 'উভয়েরই ২১! ড্র হয়েছে।' : 'Both hit 21 — Push!');
      }, 650);
    } else if (pTotal === 21) {
      const natMult = Number((2.5 * payoutScale).toFixed(2));
      setPhase('DEALER_TURN');
      setMessage(isBn ? 'ন্যাচারাল ২১! দারুণ শুরু!' : 'Natural 21! Instant Blackjack!');
      timerRef.current = window.setTimeout(() => {
        void settleSolo(
          pHand,
          dHand,
          'win',
          true,
          isBn ? `ন্যাচারাল ২১! ${natMult}x জয়।` : `Natural 21! ${natMult}x Payout.`
        );
      }, 650);
    } else {
      setPhase('PLAYER_TURN');
      setMessage(isBn ? 'আরও কার্ড নিতে Hit চাপুন অথবা থামতে Stand চাপুন।' : 'Tap Hit to draw or Stand to hold.');
    }
  }, [isBn, payoutScale, settleSolo]);

  const runDealerTurn = useCallback(
    (pHand: Card[], dHand: Card[], currentDeck: Card[]) => {
      setPhase('DEALER_TURN');
      setMessage(isBn ? 'ডিলার কার্ড টানছে...' : 'Dealer is drawing...');

      let tempDealer = [...dHand];
      let tempDeck = [...currentDeck];
      const favorUser = decideUserFavor(botWinRateRef.current);
      const biasMag = Math.abs(getWinRateBias(botWinRateRef.current));

      const step = () => {
        if (!mountedRef.current) return;
        if (calcHandTotal(tempDealer) < 17 && tempDeck.length > 0) {
          soundFx.card();
          let pickIdx = 0;
          if (biasMag >= 0.3 && tempDeck.length > 1) {
            const pTotal = calcHandTotal(pHand);
            const lookahead = Math.min(biasMag >= 0.75 ? 4 : 2, tempDeck.length);
            let bestIdx = 0;
            let bestFit = -Infinity;
            for (let i = 0; i < lookahead; i++) {
              const projected = calcHandTotal([...tempDealer, tempDeck[i]]);
              const dealerWinsIfStand = projected >= 17 && projected <= 21 && projected > pTotal;
              const dealerBusts = projected > 21;
              const fit = favorUser
                ? (dealerBusts ? 30 : projected < pTotal && projected >= 17 ? 20 : -projected)
                : (dealerWinsIfStand ? 30 : projected <= 21 && projected === pTotal ? 10 : -Math.abs(20 - projected));
              if (fit > bestFit) {
                bestFit = fit;
                bestIdx = i;
              }
            }
            pickIdx = bestIdx;
          }
          const drawnCard = tempDeck[pickIdx];
          tempDealer = [...tempDealer, drawnCard];
          tempDeck = tempDeck.filter((_, idx) => idx !== pickIdx);
          setDealerHand(tempDealer);
          setDeck(tempDeck);
          timerRef.current = window.setTimeout(step, 520);
        } else {
          const pTotal = calcHandTotal(pHand);
          const dTotal = calcHandTotal(tempDealer);
          if (dTotal > 21 || pTotal > dTotal) {
            void settleSolo(pHand, tempDealer, 'win', false, isBn ? 'দারুণ জয়! ডিলারকে হারিয়েছেন।' : 'You beat the dealer!');
          } else if (pTotal === dTotal) {
            void settleSolo(pHand, tempDealer, 'draw', false, isBn ? 'পয়েন্ট সমান — ড্র!' : 'Tie score — Push!');
          } else {
            void settleSolo(pHand, tempDealer, 'loss', false, isBn ? 'ডিলার জয়ী হয়েছে।' : 'Dealer wins this hand.');
          }
        }
      };

      timerRef.current = window.setTimeout(step, 520);
    },
    [isBn, settleSolo]
  );

  const handleSoloHit = () => {
    if (phase !== 'PLAYER_TURN' || deck.length === 0) return;
    soundFx.card();
    const rate = botWinRateRef.current;
    let pickIdx = 0;
    if (Math.abs(rate - 50) >= 20 && deck.length > 1) {
      const favorUser = decideUserFavor(rate);
      const lookahead = Math.min(Math.abs(rate - 50) >= 40 ? 4 : 2, deck.length);
      let bestIdx = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < lookahead; i++) {
        const t = calcHandTotal([...playerHand, deck[i]]);
        const s = favorUser
          ? t === 21 ? 40 : t <= 21 ? t : -20
          : t > 21 ? 30 : t <= 16 ? 10 : -t;
        if (s > bestScore) {
          bestScore = s;
          bestIdx = i;
        }
      }
      pickIdx = bestIdx;
    }
    const nextCard = deck[pickIdx];
    const nextHand = [...playerHand, nextCard];
    const nextDeck = deck.filter((_, idx) => idx !== pickIdx);
    setPlayerHand(nextHand);
    setDeck(nextDeck);

    const total = calcHandTotal(nextHand);
    if (total > 21) {
      void settleSolo(nextHand, dealerHand, 'loss', false, isBn ? '২১ অতিক্রম করেছে (Bust)!' : 'Busted over 21!');
    } else if (total === 21) {
      runDealerTurn(nextHand, dealerHand, nextDeck);
    }
  };

  // ---------------- MULTI-PLAYER TABLE (2-4P BOT & FRIEND ROOM) ----------------
  const settleTableMatch = useCallback(
    async (finalHands: SeatHand[], remainingDeck: Card[], summaryNote: string) => {
      const winnerSeat = resolveTableWinner(finalHands, mpForfeitedSeats);

      if (isMp && multiplayer && mpRoom) {
        setBusy(true);
        const playerScores: Record<string, number> = {};
        mpRoom.seats.forEach((s, idx) => {
          if (!s.isBot) {
            const h = finalHands[idx];
            const t = h ? h.total : 0;
            playerScores[s.uid] = (t <= 21 ? t * 30 : 20) + (idx === winnerSeat ? 400 : 0);
          }
        });
        try {
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winnerSeat,
            finalGameState: {
              deck: remainingDeck,
              hands: finalHands,
              lastEvent: summaryNote,
              forfeitedUids: Array.from(mpForfeitedUids)
            },
            playerScores,
            note: `cards21: ${getSeatLabel(winnerSeat)} won!`
          });
        } finally {
          if (mountedRef.current) setBusy(false);
        }
        return;
      }

      setTablePhase('SETTLED');
      setTableWinnerSeat(winnerSeat);
      const won = winnerSeat === 0;
      const payout = won ? Number((stake * botTableMult).toFixed(2)) : 0;
      setLastOutcome(won ? 'win' : 'loss');
      setLastPayout(payout);
      setMessage(
        won
          ? isBn ? `দারুণ! আপনি টেবিল জিতেছেন (+৳${payout.toFixed(2)})` : `Victory! You won the table (+৳${payout.toFixed(2)})`
          : isBn ? `${getSeatLabel(winnerSeat)} জিতেছে!` : `${getSeatLabel(winnerSeat)} won the table!`
      );
      if (won) soundFx.win();
      else soundFx.lose();

      const pTotal = finalHands[0]?.total ?? 0;
      const score = won ? (pTotal <= 21 ? pTotal * 45 : 150) + 300 : pTotal <= 21 ? pTotal * 15 : 40;
      setBusy(true);
      try {
        await onFinishRound({ payout, score, outcome: won ? 'win' : 'loss' });
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [botTableMult, getSeatLabel, isBn, isMp, mpForfeitedSeats, mpForfeitedUids, mpRoom, multiplayer, onFinishRound, stake]
  );

  const startBotTableDeal = useCallback(() => {
    soundFx.card();
    const scoreOpening = (total: number) =>
      total === 21 ? 32 : total >= 19 ? total + 5 : total === 10 || total === 11 ? 18 : total >= 17 ? 15 : 9;
    const { initialHands, restDeck } = pickCalibratedDeal(botWinRateRef.current, () => {
      const fresh = createShuffledDeck();
      let cursor = 0;
      const candHands: SeatHand[] = Array.from({ length: seatCount }, (_, idx) => {
        const cards = [fresh[cursor++], fresh[cursor++]];
        const total = calcHandTotal(cards);
        return {
          seatIndex: idx,
          cards,
          total,
          status: total === 21 ? 'blackjack' : 'active'
        };
      });
      const userScore = scoreOpening(candHands[0].total);
      const bestBotScore = Math.max(...candHands.slice(1).map((h) => scoreOpening(h.total)));
      return {
        deal: { initialHands: candHands, restDeck: fresh.slice(cursor) },
        userEdgeScore: userScore - bestBotScore
      };
    });
    setTableDeck(restDeck);
    setTableHands(initialHands);
    setTableWinnerSeat(null);
    setLastOutcome(null);
    setLastPayout(0);
    setTablePhase('PLAYING');

    const firstActive =
      initialHands[0].status === 'active'
        ? 0
        : findNextActiveSeat(initialHands, 0, new Set());

    if (firstActive === -1) {
      timerRef.current = window.setTimeout(() => {
        void settleTableMatch(initialHands, restDeck, isBn ? 'ন্যাচারাল ২১!' : 'Natural 21!');
      }, 650);
    } else {
      setTableTurnSeat(firstActive);
      setMessage(
        initialHands[0].status === 'blackjack'
          ? isBn ? 'ন্যাচারাল ২১! বটদের চাল চলছে...' : 'Natural 21! Waiting for bots...'
          : isBn ? 'হিট বা স্ট্যান্ড বেছে নিন — লক্ষ্য ২১-এর কাছাকাছি যাওয়া।' : 'Choose Hit or Stand — get closer to 21.'
      );
    }
  }, [isBn, seatCount, settleTableMatch]);

  // Auto-deal immediately when entering match (or switching seat count in bot mode)
  useEffect(() => {
    if (isMp) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBusy(false);
    if (isTableMode) {
      startBotTableDeal();
    } else {
      startSoloDeal();
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [botPlayerCount, isMp, isTableMode]); // intentionally run on mount & seat change only

  useEffect(() => {
    if (!isMp || !mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
    if (activeTableHands.length === 0) return;

    const curHand = activeTableHands[activeTableTurn];
    if (!curHand || curHand.status !== 'active' || mpForfeitedSeats.has(activeTableTurn)) {
      const nextActive = findNextActiveSeat(activeTableHands, activeTableTurn, mpForfeitedSeats);
      if (nextActive === -1) {
        void settleTableMatch(
          activeTableHands,
          activeTableDeck,
          isBn ? 'রাউন্ড শেষ! বিজয়ী নির্ধারিত হয়েছে' : 'Hand complete!'
        );
      } else {
        void multiplayer.onSyncMove(
          {
            deck: activeTableDeck,
            hands: activeTableHands,
            lastEvent: mpState.lastEvent || '',
            forfeitedUids: Array.from(mpForfeitedUids)
          },
          nextActive
        );
      }
    }
  }, [activeTableDeck, activeTableHands, activeTableTurn, isBn, isMp, mpForfeitedSeats, mpForfeitedUids, mpRoom, mpState.lastEvent, multiplayer, settleTableMatch]);

  const applyTableAction = useCallback(
    async (actorSeat: number, action: 'hit' | 'stand') => {
      if (busy) return;
      if (!isMp && tablePhase !== 'PLAYING') return;
      if (isMp && mpRoom?.status !== 'playing') return;

      const currentHands = activeTableHands.map((h) => ({ ...h, cards: [...h.cards] }));
      const hand = currentHands[actorSeat];
      if (!hand || hand.status !== 'active') return;

      let nextDeck = [...activeTableDeck];
      let note = '';

      if (action === 'hit' && nextDeck.length > 0) {
        soundFx.card();
        const card = nextDeck[0];
        nextDeck = nextDeck.slice(1);
        hand.cards.push(card);
        hand.total = calcHandTotal(hand.cards);
        if (hand.total > 21) {
          hand.status = 'busted';
          note = isBn ? `${getSeatLabel(actorSeat)} বাস্ট হয়েছে (${hand.total})` : `${getSeatLabel(actorSeat)} busted (${hand.total})`;
        } else if (hand.total === 21) {
          hand.status = 'stood';
          note = isBn ? `${getSeatLabel(actorSeat)} ২১ ছুঁয়েছে!` : `${getSeatLabel(actorSeat)} hit 21!`;
        } else {
          note = isBn ? `${getSeatLabel(actorSeat)} কার্ড নিয়েছে` : `${getSeatLabel(actorSeat)} hit`;
        }
      } else {
        soundFx.click();
        hand.status = 'stood';
        note = isBn ? `${getSeatLabel(actorSeat)} স্ট্যান্ড করেছে` : `${getSeatLabel(actorSeat)} stood`;
      }

      const turnDone = hand.status !== 'active';
      const nextSeat = turnDone
        ? findNextActiveSeat(currentHands, actorSeat, mpForfeitedSeats)
        : actorSeat;

      if (nextSeat === -1) {
        if (!isMp) {
          setTableHands(currentHands);
          setTableDeck(nextDeck);
        }
        await settleTableMatch(currentHands, nextDeck, note);
        return;
      }

      if (isMp && multiplayer) {
        setBusy(true);
        try {
          await multiplayer.onSyncMove(
            {
              deck: nextDeck,
              hands: currentHands,
              lastEvent: note,
              forfeitedUids: Array.from(mpForfeitedUids)
            },
            nextSeat
          );
        } finally {
          if (mountedRef.current) setBusy(false);
        }
      } else {
        setTableHands(currentHands);
        setTableDeck(nextDeck);
        setTableTurnSeat(nextSeat);
        setMessage(note);
      }
    },
    [
      activeTableDeck,
      activeTableHands,
      busy,
      getSeatLabel,
      isBn,
      isMp,
      mpForfeitedSeats,
      mpForfeitedUids,
      mpRoom?.status,
      multiplayer,
      settleTableMatch,
      tablePhase
    ]
  );

  useEffect(() => {
    if (!isTableMode || busy) return;
    if (isMp) {
      if (!mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
      const seatObj = mpRoom.seats[activeTableTurn];
      if (!seatObj || !seatObj.isBot) return;
    } else {
      if (tablePhase !== 'PLAYING' || activeTableTurn === 0) return;
    }

    const activeHand = activeTableHands[activeTableTurn];
    if (!activeHand || activeHand.status !== 'active') return;

    timerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      let decision: 'hit' | 'stand' = activeHand.total < 17 ? 'hit' : 'stand';
      if (!isMp) {
        const rate = botWinRateRef.current;
        if (rate >= 70 && activeHand.total >= 15 && activeHand.total <= 16 && Math.random() < (rate - 60) / 80) {
          decision = 'stand';
        } else if (rate >= 85 && (activeHand.total === 17 || activeHand.total === 18) && Math.random() < 0.35) {
          decision = 'hit';
        }
      }
      void applyTableAction(activeTableTurn, decision);
    }, 620);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [activeTableHands, activeTableTurn, applyTableAction, busy, isMp, isTableMode, mpRoom, multiplayer?.isHost, tablePhase]);

  const renderCard = (card: Card, hidden = false, idx = 0, size: 'xs' | 'sm' | 'md' = 'md') => (
    <PlayingCard
      key={hidden ? `hidden-${idx}` : `${card.suit}-${card.rank}-${idx}`}
      card={{ suit: card.suit as SuitSymbol, rank: card.rank, value: card.value }}
      hidden={hidden}
      size={size}
      backTheme="indigo"
    />
  );

  const getEasyHint = (total: number) => {
    if (total <= 11) return isBn ? 'সহজ পরামর্শ: নিরাপদ — Hit নিন' : 'Tip: Safe to Hit';
    if (total <= 16) return isBn ? 'সহজ পরামর্শ: ঝুঁকিপূর্ণ (Hit বা Stand)' : 'Tip: Careful — Hit or Stand';
    return isBn ? 'সহজ পরামর্শ: শক্তিশালী হাত — Stand ভালো' : 'Tip: Strong total — Stand recommended';
  };

  // ---------------- RENDER 2-4P TABLE MODE ----------------
  if (isTableMode) {
    const isMyTableTurn = isMp
      ? mpRoom?.status === 'playing' && activeTableTurn === mySeat && activeTableHands[mySeat]?.status === 'active' && !busy
      : tablePhase === 'PLAYING' && activeTableTurn === 0 && activeTableHands[0]?.status === 'active' && !busy;

    const allSettled = isMp ? mpRoom?.status === 'completed' : tablePhase === 'SETTLED';
    const myHandObj = activeTableHands[mySeat];
    const rivalHands = activeTableHands.filter((h) => h.seatIndex !== mySeat);

    const bannerText = isMp
      ? mpState.lastEvent || (isMyTableTurn ? (isBn ? 'আপনার চাল: Hit বা Stand চাপুন' : 'Your turn: Tap Hit or Stand') : `${getSeatLabel(activeTableTurn)}...`)
      : message || (isBn ? 'টেবিলে খেলা চলছে' : 'Table in play');

    return (
      <CardTableSurface theme="emerald" className="w-full">
        {/* Table Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
          <div className="flex items-center gap-2.5 text-sm">
            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              {isMp ? <Users className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div>
              <div className="font-display font-bold leading-tight">
                {isMp
                  ? isBn ? `রয়্যাল ২১ টেবিল (${mpRoom?.roomCode})` : `Royal 21 Room (${mpRoom?.roomCode})`
                  : isBn ? `রয়্যাল ২১ (${seatCount} প্লেয়ার টেবিল)` : `Royal 21 (${seatCount}P Table)`}
              </div>
              <div className="text-[11px] text-emerald-100/80">
                {isBn ? '২১-এর সবচেয়ে কাছে থাকলেই পট জয়' : 'Closest to 21 without busting wins'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CasinoPotBadge
              label={isMp ? (isBn ? 'মোট পট' : 'Total Pot') : isBn ? `জয় (${botTableMult}x)` : `Win (${botTableMult}x)`}
              value={isMp ? `৳${mpRoom?.totalPot.toFixed(0)}` : `৳${(stake * botTableMult).toFixed(0)}`}
            />
            <GameBalanceBadge balance={userBalance} lang={lang} />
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
                className="min-h-[40px] px-3 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                {isBn ? 'হার মানুন' : 'Forfeit'}
              </button>
            )}
          </div>
        </div>

        {/* Opponents Seated Around Top Arc */}
        <div className={`grid gap-3 mb-4 ${rivalHands.length === 1 ? 'grid-cols-1 max-w-xs mx-auto' : rivalHands.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
          {rivalHands.map((hand) => {
            const isTurn = !allSettled && activeTableTurn === hand.seatIndex;
            const isWinner = tableWinnerSeat === hand.seatIndex;
            const hideSecond = !allSettled && hand.status === 'active';
            const statusText =
              hand.status === 'busted'
                ? 'BUST'
                : hand.status === 'blackjack'
                  ? '21!'
                  : hand.status === 'stood'
                    ? isBn ? 'স্ট্যান্ড' : 'STOOD'
                    : isTurn
                      ? isBn ? 'খেলছে' : 'PLAYING'
                      : isBn ? 'অপেক্ষায়' : 'WAIT';

            return (
              <div
                key={hand.seatIndex}
                className={`rounded-2xl p-3 border transition-all ${
                  isWinner
                    ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/60'
                    : isTurn
                      ? 'bg-amber-500/15 border-amber-300'
                      : 'bg-black/30 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-2">
                  <span className="font-bold flex items-center gap-1.5 truncate">
                    {isWinner && <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    <span className="truncate">{getSeatLabel(hand.seatIndex)}</span>
                  </span>
                  <span className="font-mono font-bold tabular-nums px-2 py-0.5 rounded bg-black/45 text-amber-200 shrink-0">
                    {hideSecond ? `${hand.cards[0]?.value ?? '?'} + ?` : hand.total} · {statusText}
                  </span>
                </div>
                <div className="flex items-center justify-center -space-x-2">
                  {hand.cards.map((c, cIdx) => renderCard(c, hideSecond && cIdx === 1, cIdx, 'xs'))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Felt Deck Shoe & Status */}
        <div className="my-3 py-3 px-4 rounded-2xl bg-black/25 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-4 shrink-0">
              <PlayingCard hidden size="xs" backTheme="indigo" />
              <PlayingCard hidden size="xs" backTheme="indigo" />
            </div>
            <div className="text-xs">
              <div className="font-bold text-amber-200">
                {isBn ? 'কার্ড শ্যু (Deck)' : 'Dealer Shoe'} · {activeTableDeck.length}
              </div>
              <div className="text-[11px] text-white/75">{bannerText}</div>
            </div>
          </div>

          {lastOutcome && !isMp && (
            <span className={`font-mono text-sm font-extrabold tabular-nums ${lastOutcome === 'win' ? 'text-emerald-300' : 'text-rose-300'}`}>
              {lastOutcome === 'win' ? `+৳${lastPayout.toFixed(0)}` : `-৳${stake}`}
            </span>
          )}
        </div>

        {/* Bottom Player Seat */}
        {myHandObj && (
          <div className="pt-3 border-t border-white/15 space-y-3">
            <ActionGuideBanner
              isMyTurn={isMyTableTurn}
              text={
                isMyTableTurn
                  ? getEasyHint(myHandObj.total)
                  : allSettled
                    ? bannerText
                    : isBn ? 'প্রতিপক্ষের চালের জন্য অপেক্ষা করুন...' : 'Waiting for table...'
              }
              rightSlot={
                <span className="px-2.5 py-1 rounded-lg bg-black/45 font-mono text-xs font-extrabold tabular-nums text-amber-300">
                  {isBn ? 'আপনার পয়েন্ট:' : 'Your Total:'} {myHandObj.total}
                </span>
              }
            />

            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap py-1">
              {myHandObj.cards.map((c, cIdx) => renderCard(c, false, cIdx, 'md'))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isMyTableTurn && (
                <>
                  <button
                    type="button"
                    onClick={() => void applyTableAction(mySeat, 'hit')}
                    disabled={busy}
                    className="min-h-[44px] px-7 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm shadow-lg transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {isBn ? 'হিট (কার্ড নিন)' : 'Hit (+Card)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void applyTableAction(mySeat, 'stand')}
                    disabled={busy}
                    className="min-h-[44px] px-7 rounded-xl bg-white text-slate-900 hover:bg-amber-100 font-extrabold text-sm shadow-lg transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {isBn ? 'স্ট্যান্ড (থামুন)' : 'Stand (Hold)'}
                  </button>
                </>
              )}

              {!isMp && tablePhase === 'SETTLED' && stake === 0 && (
                <button
                  type="button"
                  onClick={startBotTableDeal}
                  disabled={busy}
                  className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isBn ? 'নতুন ফ্রি হ্যান্ড খেলুন' : 'Deal Next Free Hand'}
                </button>
              )}
            </div>
          </div>
        )}
      </CardTableSurface>
    );
  }

  // ---------------- RENDER CLASSIC 1vDEALER FELT TABLE ----------------
  const pTotal = calcHandTotal(playerHand);
  const dDisplayTotal =
    phase === 'PLAYER_TURN' && dealerHand.length > 0 ? dealerHand[0].value : calcHandTotal(dealerHand);

  return (
    <CardTableSurface theme="emerald" className="w-full">
      {/* Top Felt Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'রয়্যাল ২১ ক্যাসিনো টেবিল' : 'Royal 21 Felt Table'}
            </div>
            <div className="text-[11px] text-emerald-100/80 font-mono tabular-nums">
              {isBn
                ? `জয় ${(2 * payoutScale).toFixed(2)}x · ন্যাচারাল ২১ ${(2.5 * payoutScale).toFixed(2)}x`
                : `Win ${(2 * payoutScale).toFixed(2)}x · Natural 21 ${(2.5 * payoutScale).toFixed(2)}x`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CasinoPotBadge
            label={isBn ? 'টেবিল স্টেক' : 'Table Stake'}
            value={`৳${stake}`}
          />
          <GameBalanceBadge balance={userBalance} lang={lang} />
        </div>
      </div>

      <div className="space-y-5">
        {/* Top Dealer Seat */}
        <div className="max-w-md mx-auto">
          <TableSeatPod
            name={isBn ? 'লাইভ ডিলার' : 'Table Dealer'}
            subtitle={dealerHand.length > 0 ? (phase === 'PLAYER_TURN' ? `${dDisplayTotal} + ?` : `${dDisplayTotal} pts`) : undefined}
            isTurn={phase === 'DEALER_TURN'}
            turnLabel={isBn ? 'টানছে' : 'DRAW'}
            isBot
            compact
          />
          <div className="flex items-center justify-center gap-2.5 mt-3 min-h-[6.5rem]">
            {dealerHand.map((c, idx) => renderCard(c, phase === 'PLAYER_TURN' && idx === 1, idx, 'md'))}
          </div>
        </div>

        {/* Center Felt Guide + Deck Shoe */}
        <ActionGuideBanner
          isMyTurn={phase === 'PLAYER_TURN'}
          text={phase === 'PLAYER_TURN' ? getEasyHint(pTotal) : message || (isBn ? 'কার্ড ডিল হয়েছে!' : 'Cards dealt!')}
          rightSlot={
            lastOutcome ? (
              <span
                className={`font-mono text-sm font-extrabold tabular-nums ${
                  lastOutcome === 'win'
                    ? 'text-emerald-300'
                    : lastOutcome === 'draw'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                }`}
              >
                {lastOutcome === 'win' ? `+৳${lastPayout}` : lastOutcome === 'draw' ? `৳${lastPayout} Refund` : `-৳${stake}`}
              </span>
            ) : (
              <span className="text-[11px] font-mono text-emerald-100/80">
                Deck: {deck.length}
              </span>
            )
          }
        />

        {/* Bottom Player Seat */}
        <div className="pt-2 border-t border-white/15 space-y-4">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-emerald-100/85">
            <span className="font-bold">{isBn ? 'আপনার হ্যান্ড' : 'Your Hand'}</span>
            {playerHand.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-lg bg-black/40 font-mono tabular-nums font-extrabold text-amber-300 text-sm">
                {pTotal} / 21
              </span>
            )}
          </div>

          <div className="flex items-center justify-center gap-2.5 sm:gap-3 min-h-[6.8rem] flex-wrap">
            {playerHand.map((c, idx) => renderCard(c, false, idx, 'md'))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {phase === 'PLAYER_TURN' && (
              <>
                <button
                  type="button"
                  onClick={handleSoloHit}
                  className="min-h-[44px] px-7 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm shadow-lg transition-transform active:scale-95 cursor-pointer"
                >
                  {isBn ? 'হিট (আরও কার্ড নিন)' : 'Hit (+Card)'}
                </button>
                <button
                  type="button"
                  onClick={() => runDealerTurn(playerHand, dealerHand, deck)}
                  className="min-h-[44px] px-7 rounded-xl bg-white text-slate-900 hover:bg-amber-100 font-extrabold text-sm shadow-lg transition-transform active:scale-95 cursor-pointer"
                >
                  {isBn ? 'স্ট্যান্ড (থামুন)' : 'Stand (Hold)'}
                </button>
              </>
            )}

            {phase === 'SETTLED' && stake === 0 && (
              <button
                type="button"
                onClick={startSoloDeal}
                disabled={busy}
                className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isBn ? 'আবার ফ্রি খেলুন' : 'Play Free Hand'}
              </button>
            )}
          </div>
        </div>
      </div>
    </CardTableSurface>
  );
};
