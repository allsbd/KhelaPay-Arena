import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { Bot, Flag, RotateCcw, Spade, Trophy, Users } from 'lucide-react';
import { calcHandTotal, createShuffledDeck, MultiplayerCard } from '../../utils/multiplayerGameInit';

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

  // All busted: closest to 21 wins
  const sortedBusts = [...pool].sort((a, b) => a.total - b.total || a.seatIndex - b.seatIndex);
  return sortedBusts[0]?.seatIndex ?? 0;
}

export const Cards21Game: React.FC<Cards21GameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 1,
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

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isMp) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPhase('READY');
    setPlayerHand([]);
    setDealerHand([]);
    setTablePhase('READY');
    setTableHands([]);
    setTableTurnSeat(0);
    setTableWinnerSeat(null);
    setLastOutcome(null);
    setLastPayout(0);
    setMessage('');
    setBusy(false);
  }, [botPlayerCount, isMp]);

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
      return isBn ? `বট ${sIdx}` : `Bot ${sIdx}`;
    },
    [isBn, isMp, mpRoom, multiplayer?.currentUid]
  );

  // ---------------- CLASSIC 1vDEALER HANDLERS ----------------
  const settleSolo = async (
    pHand: Card[],
    dHand: Card[],
    outcome: 'win' | 'loss' | 'draw',
    isNatural: boolean,
    note: string
  ) => {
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
  };

  const startSoloDeal = () => {
    soundFx.card();
    const fresh = createShuffledDeck();
    const pHand = [fresh[0], fresh[2]];
    const dHand = [fresh[1], fresh[3]];
    const rest = fresh.slice(4);
    setDeck(rest);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setLastOutcome(null);
    setLastPayout(0);

    const pTotal = calcHandTotal(pHand);
    const dTotal = calcHandTotal(dHand);
    if (pTotal === 21 && dTotal === 21) {
      void settleSolo(pHand, dHand, 'draw', false, isBn ? 'উভয়েরই ২১! ড্র হয়েছে।' : 'Both hit 21 — Push!');
    } else if (pTotal === 21) {
      const natMult = Number((2.5 * payoutScale).toFixed(2));
      void settleSolo(
        pHand,
        dHand,
        'win',
        true,
        isBn ? `ন্যাচারাল ২১! ${natMult}x জয়।` : `Natural 21! ${natMult}x Payout.`
      );
    } else {
      setPhase('PLAYER_TURN');
      setMessage(isBn ? 'হিট বা স্ট্যান্ড নির্বাচন করুন' : 'Choose Hit or Stand');
    }
  };

  const handleSoloHit = () => {
    if (phase !== 'PLAYER_TURN' || deck.length === 0) return;
    soundFx.card();
    const nextCard = deck[0];
    const nextHand = [...playerHand, nextCard];
    const nextDeck = deck.slice(1);
    setPlayerHand(nextHand);
    setDeck(nextDeck);

    const total = calcHandTotal(nextHand);
    if (total > 21) {
      void settleSolo(nextHand, dealerHand, 'loss', false, isBn ? '২১ অতিক্রম করেছে (Bust)!' : 'Busted over 21!');
    } else if (total === 21) {
      runDealerTurn(nextHand, dealerHand, nextDeck);
    }
  };

  const runDealerTurn = (pHand: Card[], dHand: Card[], currentDeck: Card[]) => {
    setPhase('DEALER_TURN');
    setMessage(isBn ? 'ডিলার কার্ড টানছে...' : 'Dealer is drawing...');

    let tempDealer = [...dHand];
    let tempDeck = [...currentDeck];

    const step = () => {
      if (!mountedRef.current) return;
      if (calcHandTotal(tempDealer) < 17 && tempDeck.length > 0) {
        soundFx.card();
        tempDealer = [...tempDealer, tempDeck[0]];
        tempDeck = tempDeck.slice(1);
        setDealerHand(tempDealer);
        setDeck(tempDeck);
        timerRef.current = window.setTimeout(step, 550);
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

    timerRef.current = window.setTimeout(step, 550);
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

      // Multi-Bot Mode settle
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

  // If Friend Room starts with someone already having Natural 21 and all others inactive/done, or turnSeat already stood (e.g. Seat 0 got Blackjack on deal!)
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

  const startBotTableDeal = () => {
    if (busy) return;
    soundFx.card();
    const fresh = createShuffledDeck();
    let cursor = 0;
    const initialHands: SeatHand[] = Array.from({ length: seatCount }, (_, idx) => {
      const cards = [fresh[cursor++], fresh[cursor++]];
      const total = calcHandTotal(cards);
      return {
        seatIndex: idx,
        cards,
        total,
        status: total === 21 ? 'blackjack' : 'active'
      };
    });
    const restDeck = fresh.slice(cursor);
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
      void settleTableMatch(initialHands, restDeck, isBn ? 'ন্যাচারাল ২১!' : 'Natural 21!');
    } else {
      setTableTurnSeat(firstActive);
      setMessage(
        initialHands[0].status === 'blackjack'
          ? isBn ? 'ন্যাচারাল ২১! বটদের চাল চলছে...' : 'Natural 21! Waiting for bots...'
          : isBn ? 'হিট বা স্ট্যান্ড নির্বাচন করুন' : 'Choose Hit or Stand'
      );
    }
  };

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

      // If hit and still active (< 21), stay on same seat!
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

  // Bot turn for Table Mode (both Multi-Bot seats AND Host-controlled Bot seats in Friend Room)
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
      const decision: 'hit' | 'stand' = activeHand.total < 17 ? 'hit' : 'stand';
      void applyTableAction(activeTableTurn, decision);
    }, 600);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [activeTableHands, activeTableTurn, applyTableAction, busy, isMp, isTableMode, mpRoom, multiplayer?.isHost, tablePhase]);

  const renderCard = (card: Card, hidden = false, idx = 0, compact = false) => {
    const sizeCls = compact ? 'w-12 h-18 sm:w-14 sm:h-20 p-1.5' : 'w-16 h-24 sm:w-20 sm:h-28 p-2';
    if (hidden) {
      return (
        <div
          key={`hidden-${idx}`}
          className={`${sizeCls} rounded-lg bg-slate-900 border-2 border-emerald-400/50 flex items-center justify-center shadow-sm`}
        >
          <Spade className="w-5 h-5 text-emerald-400/70" />
        </div>
      );
    }
    const isRed = card.suit === '♥' || card.suit === '♦';
    return (
      <div
        key={`${card.suit}-${card.rank}-${idx}`}
        className={`${sizeCls} rounded-lg bg-white border border-slate-200 flex flex-col justify-between shadow-sm transition-transform duration-150`}
      >
        <span className={`${compact ? 'text-xs' : 'text-sm'} font-bold leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
        <span className={`${compact ? 'text-lg' : 'text-2xl'} text-center leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.suit}
        </span>
        <span className={`${compact ? 'text-xs' : 'text-sm'} font-bold leading-none self-end rotate-180 ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
      </div>
    );
  };

  // ---------------- RENDER 2-4P TABLE MODE ----------------
  if (isTableMode) {
    const isMyTableTurn = isMp
      ? mpRoom?.status === 'playing' && activeTableTurn === mySeat && activeTableHands[mySeat]?.status === 'active' && !busy
      : tablePhase === 'PLAYING' && activeTableTurn === 0 && activeTableHands[0]?.status === 'active' && !busy;

    const allSettled = isMp ? mpRoom?.status === 'completed' : tablePhase === 'SETTLED';
    const bannerText = isMp ? (mpState.lastEvent || (isMyTableTurn ? (isBn ? 'আপনার চাল: হিট বা স্ট্যান্ড করুন' : 'Your turn: Hit or Stand') : `${getSeatLabel(activeTableTurn)}...`)) : (message || (isBn ? 'নতুন টেবিল রাউন্ডের জন্য প্রস্তুত' : 'Ready for table deal'));

    return (
      <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F5132] text-white">
        <div className="px-5 py-3.5 bg-black/25 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 text-sm">
            {isMp ? <Users className="w-4 h-4 text-emerald-300" /> : <Bot className="w-4 h-4 text-emerald-300" />}
            <span className="font-display font-semibold">
              {isMp
                ? isBn ? `রয়্যাল ২১ টেবিল (${mpRoom?.roomCode})` : `Royal 21 Room (${mpRoom?.roomCode})`
                : isBn ? `রয়্যাল ২১ (${seatCount} প্লেয়ার)` : `Royal 21 (${seatCount}P Table)`}
            </span>
            <span className="text-white/50">·</span>
            <span className="font-mono text-emerald-200 tabular-nums">
              {isMp
                ? isBn ? `পট: ৳${mpRoom?.totalPot.toFixed(2)}` : `Pot: ৳${mpRoom?.totalPot.toFixed(2)}`
                : isBn ? `স্টেক: ৳${stake} · ${botTableMult}x` : `Stake: ৳${stake} · ${botTableMult}x`}
            </span>
          </div>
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
              className="px-3 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              {isBn ? 'হার মানুন' : 'Forfeit'}
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Status Banner */}
          <div className="py-2.5 px-4 rounded-lg bg-black/30 border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-white">{bannerText}</span>
            {lastOutcome && !isMp && (
              <span className={`font-mono text-sm font-semibold tabular-nums ${lastOutcome === 'win' ? 'text-emerald-300' : 'text-rose-300'}`}>
                {lastOutcome === 'win' ? `+৳${lastPayout.toFixed(2)}` : `-৳${stake}`}
              </span>
            )}
          </div>

          {/* 2-4 Player Hands Grid */}
          {activeTableHands.length === 0 ? (
            <div className="py-10 text-center text-sm text-emerald-100/70">
              {isBn ? 'সকল খেলোয়াড়কে কার্ড দিতে "কার্ড ডিল করুন" চাপুন' : 'Press Deal Table to deal 2 cards to all players'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeTableHands.map((hand) => {
                const isTurn = !allSettled && activeTableTurn === hand.seatIndex;
                const isMine = hand.seatIndex === mySeat;
                const isWinner = tableWinnerSeat === hand.seatIndex;
                const hideSecond = !allSettled && !isMine && hand.status === 'active';

                return (
                  <div
                    key={hand.seatIndex}
                    className={`rounded-xl p-4 border transition-all ${
                      isTurn
                        ? 'bg-black/40 border-amber-400 ring-2 ring-amber-400/50'
                        : isWinner
                          ? 'bg-emerald-950/60 border-emerald-400'
                          : 'bg-black/25 border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-3">
                      <span className="font-bold flex items-center gap-1.5">
                        {isWinner && <Trophy className="w-3.5 h-3.5 text-amber-400" />}
                        <span>{getSeatLabel(hand.seatIndex)}</span>
                      </span>
                      <span className="font-mono font-bold tabular-nums px-2 py-0.5 rounded bg-black/40">
                        {hideSecond ? `${hand.cards[0]?.value ?? '?'} + ?` : hand.total} ·{' '}
                        {hand.status === 'busted'
                          ? 'BUST'
                          : hand.status === 'blackjack'
                            ? '21!'
                            : hand.status === 'stood'
                              ? isBn ? 'স্ট্যান্ড' : 'STOOD'
                              : isTurn
                                ? isBn ? 'চাল' : 'TURN'
                                : isBn ? 'অপেক্ষায়' : 'WAIT'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {hand.cards.map((c, cIdx) => renderCard(c, hideSecond && cIdx === 1, cIdx, true))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!isMp && (tablePhase === 'READY' || tablePhase === 'SETTLED') && (
              <button
                onClick={startBotTableDeal}
                disabled={busy}
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                {tablePhase === 'SETTLED'
                  ? isBn ? 'আবার খেলুন' : 'Play Again'
                  : isBn ? 'টেবিলে ডিল করুন' : 'Deal Table'}
              </button>
            )}

            {isMyTableTurn && (
              <>
                <button
                  onClick={() => void applyTableAction(mySeat, 'hit')}
                  disabled={busy}
                  className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isBn ? 'হিট (কার্ড নিন)' : 'Hit'}
                </button>
                <button
                  onClick={() => void applyTableAction(mySeat, 'stand')}
                  disabled={busy}
                  className="px-5 py-2.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isBn ? 'স্ট্যান্ড (থামুন)' : 'Stand'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- RENDER CLASSIC 1vDEALER MODE ----------------
  const pTotal = calcHandTotal(playerHand);
  const dDisplayTotal =
    phase === 'PLAYER_TURN' && dealerHand.length > 0 ? dealerHand[0].value : calcHandTotal(dealerHand);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F5132] text-white">
      <div className="px-5 py-3.5 bg-black/25 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-semibold">
            {isBn ? 'রয়্যাল ২১ কার্ড টেবিল' : 'Royal 21 Felt Table'}
          </span>
          <span className="text-white/50">·</span>
          <span className="font-mono text-emerald-200 tabular-nums">
            {isBn ? `স্টেক: ৳${stake}` : `Stake: ৳${stake}`}
          </span>
        </div>
        <div className="text-xs text-emerald-100/80 font-mono tabular-nums">
          {isBn
            ? `জয় ${(2 * payoutScale).toFixed(2)}x · ন্যাচারাল ২১ ${(2.5 * payoutScale).toFixed(2)}x`
            : `Win ${(2 * payoutScale).toFixed(2)}x · Natural 21 ${(2.5 * payoutScale).toFixed(2)}x`}
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-8">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-emerald-100/80">
            <span>{isBn ? 'ডিলার হ্যান্ড' : 'Dealer Hand'}</span>
            {dealerHand.length > 0 && (
              <span className="font-mono tabular-nums font-semibold text-white">
                {phase === 'PLAYER_TURN' ? `${dDisplayTotal} + ?` : dDisplayTotal}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 min-h-[7rem]">
            {dealerHand.length === 0 ? (
              <div className="text-sm text-emerald-100/60">
                {isBn ? 'রাউন্ড শুরু করতে "ডিল করুন" চাপুন' : 'Press Deal Hand to begin'}
              </div>
            ) : (
              dealerHand.map((c, idx) => renderCard(c, phase === 'PLAYER_TURN' && idx === 1, idx))
            )}
          </div>
        </div>

        <div className="py-3 px-4 rounded-lg bg-black/25 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-white">
            {message || (isBn ? 'নতুন রাউন্ডের জন্য প্রস্তুত' : 'Ready for a new round')}
          </span>
          {lastOutcome && (
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                lastOutcome === 'win'
                  ? 'text-emerald-300'
                  : lastOutcome === 'draw'
                  ? 'text-amber-300'
                  : 'text-rose-300'
              }`}
            >
              {lastOutcome === 'win'
                ? `+৳${lastPayout}`
                : lastOutcome === 'draw'
                ? `৳${lastPayout} Refund`
                : `-৳${stake}`}
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-emerald-100/80">
            <span>{isBn ? 'আপনার হ্যান্ড' : 'Your Hand'}</span>
            {playerHand.length > 0 && (
              <span className="font-mono tabular-nums font-semibold text-white">{pTotal}</span>
            )}
          </div>
          <div className="flex items-center gap-3 min-h-[7rem] flex-wrap">
            {playerHand.map((c, idx) => renderCard(c, false, idx))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {(phase === 'READY' || phase === 'SETTLED') && (
            <button
              onClick={startSoloDeal}
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {phase === 'SETTLED'
                ? isBn ? 'আবার খেলুন' : 'Play Again'
                : isBn ? 'কার্ড ডিল করুন' : 'Deal Hand'}
            </button>
          )}

          {phase === 'PLAYER_TURN' && (
            <>
              <button
                onClick={handleSoloHit}
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBn ? 'হিট (কার্ড নিন)' : 'Hit'}
              </button>
              <button
                onClick={() => runDealerTurn(playerHand, dealerHand, deck)}
                className="px-5 py-2.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBn ? 'স্ট্যান্ড (থামুন)' : 'Stand'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
