import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { RotateCcw, Spade } from 'lucide-react';

interface Card {
  suit: '♠' | '♥' | '♦' | '♣';
  rank: string;
  value: number;
}

interface Cards21GameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

const SUITS: Card['suit'][] = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      let value = Number(rank);
      if (rank === 'A') value = 11;
      else if (['J', 'Q', 'K'].includes(rank)) value = 10;
      deck.push({ suit, rank, value });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handTotal(cards: Card[]): number {
  let total = cards.reduce((acc, c) => acc + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export const Cards21Game: React.FC<Cards21GameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [phase, setPhase] = useState<'READY' | 'PLAYER_TURN' | 'DEALER_TURN' | 'SETTLED'>('READY');
  const [deck, setDeck] = useState<Card[]>([]);
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [message, setMessage] = useState<string>('');
  const [lastOutcome, setLastOutcome] = useState<'win' | 'loss' | 'draw' | null>(null);
  const [lastPayout, setLastPayout] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const settle = async (
    pHand: Card[],
    dHand: Card[],
    outcome: 'win' | 'loss' | 'draw',
    isNatural: boolean,
    note: string
  ) => {
    setPhase('SETTLED');
    setLastOutcome(outcome);
    setMessage(note);
    const pTotal = handTotal(pHand);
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
      setBusy(false);
    }
  };

  const startDeal = () => {
    soundFx.card();
    const fresh = createDeck();
    const pHand = [fresh[0], fresh[2]];
    const dHand = [fresh[1], fresh[3]];
    const rest = fresh.slice(4);
    setDeck(rest);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setLastOutcome(null);
    setLastPayout(0);

    const pTotal = handTotal(pHand);
    const dTotal = handTotal(dHand);
    if (pTotal === 21 && dTotal === 21) {
      settle(pHand, dHand, 'draw', false, lang === 'bn' ? 'উভয়েরই ২১! ড্র হয়েছে।' : 'Both hit 21 — Push!');
    } else if (pTotal === 21) {
      const natMult = Number((2.5 * payoutScale).toFixed(2));
      settle(
        pHand,
        dHand,
        'win',
        true,
        lang === 'bn' ? `ন্যাচারাল ২১! ${natMult}x জয়।` : `Natural 21! ${natMult}x Payout.`
      );
    } else {
      setPhase('PLAYER_TURN');
      setMessage(lang === 'bn' ? 'হিট বা স্ট্যান্ড নির্বাচন করুন' : 'Choose Hit or Stand');
    }
  };

  const handleHit = () => {
    if (phase !== 'PLAYER_TURN' || deck.length === 0) return;
    soundFx.card();
    const nextCard = deck[0];
    const nextHand = [...playerHand, nextCard];
    const nextDeck = deck.slice(1);
    setPlayerHand(nextHand);
    setDeck(nextDeck);

    const total = handTotal(nextHand);
    if (total > 21) {
      settle(nextHand, dealerHand, 'loss', false, lang === 'bn' ? '২১ অতিক্রম করেছে (Bust)!' : 'Busted over 21!');
    } else if (total === 21) {
      runDealerTurn(nextHand, dealerHand, nextDeck);
    }
  };

  const runDealerTurn = (pHand: Card[], dHand: Card[], currentDeck: Card[]) => {
    setPhase('DEALER_TURN');
    setMessage(lang === 'bn' ? 'ডিলার কার্ড টানছে...' : 'Dealer is drawing...');

    let tempDealer = [...dHand];
    let tempDeck = [...currentDeck];

    const step = () => {
      if (handTotal(tempDealer) < 17 && tempDeck.length > 0) {
        soundFx.card();
        tempDealer = [...tempDealer, tempDeck[0]];
        tempDeck = tempDeck.slice(1);
        setDealerHand(tempDealer);
        setDeck(tempDeck);
        timerRef.current = window.setTimeout(step, 550);
      } else {
        const pTotal = handTotal(pHand);
        const dTotal = handTotal(tempDealer);
        if (dTotal > 21 || pTotal > dTotal) {
          settle(pHand, tempDealer, 'win', false, lang === 'bn' ? 'দারুণ জয়! ডিলারকে হারিয়েছেন।' : 'You beat the dealer!');
        } else if (pTotal === dTotal) {
          settle(pHand, tempDealer, 'draw', false, lang === 'bn' ? 'পয়েন্ট সমান — ড্র!' : 'Tie score — Push!');
        } else {
          settle(pHand, tempDealer, 'loss', false, lang === 'bn' ? 'ডিলার জয়ী হয়েছে।' : 'Dealer wins this hand.');
        }
      }
    };

    timerRef.current = window.setTimeout(step, 550);
  };

  const renderCard = (card: Card, hidden = false, idx = 0) => {
    if (hidden) {
      return (
        <div
          key={`hidden-${idx}`}
          className="w-16 h-24 sm:w-20 sm:h-28 rounded-lg bg-slate-900 border-2 border-emerald-400/50 flex items-center justify-center shadow-sm"
        >
          <Spade className="w-6 h-6 text-emerald-400/70" />
        </div>
      );
    }
    const isRed = card.suit === '♥' || card.suit === '♦';
    return (
      <div
        key={`${card.suit}-${card.rank}-${idx}`}
        className="w-16 h-24 sm:w-20 sm:h-28 rounded-lg bg-white border border-slate-200 p-2 flex flex-col justify-between shadow-sm transition-transform duration-150"
      >
        <span className={`text-sm font-bold leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
        <span className={`text-2xl text-center leading-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.suit}
        </span>
        <span className={`text-sm font-bold leading-none self-end rotate-180 ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
          {card.rank}
        </span>
      </div>
    );
  };

  const pTotal = handTotal(playerHand);
  const dDisplayTotal =
    phase === 'PLAYER_TURN' && dealerHand.length > 0 ? dealerHand[0].value : handTotal(dealerHand);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F5132] text-white">
      <div className="px-5 py-3.5 bg-black/25 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-semibold">
            {lang === 'bn' ? 'রয়্যাল ২১ কার্ড টেবিল' : 'Royal 21 Felt Table'}
          </span>
          <span className="text-white/50">·</span>
          <span className="font-mono text-emerald-200 tabular-nums">
            {lang === 'bn' ? `স্টেক: ৳${stake}` : `Stake: ৳${stake}`}
          </span>
        </div>
        <div className="text-xs text-emerald-100/80 font-mono tabular-nums">
          {lang === 'bn'
            ? `জয় ${(2 * payoutScale).toFixed(2)}x · ন্যাচারাল ২১ ${(2.5 * payoutScale).toFixed(2)}x`
            : `Win ${(2 * payoutScale).toFixed(2)}x · Natural 21 ${(2.5 * payoutScale).toFixed(2)}x`}
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-8">
        {/* Dealer Zone */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-emerald-100/80">
            <span>{lang === 'bn' ? 'ডিলার হ্যান্ড' : 'Dealer Hand'}</span>
            {dealerHand.length > 0 && (
              <span className="font-mono tabular-nums font-semibold text-white">
                {phase === 'PLAYER_TURN' ? `${dDisplayTotal} + ?` : dDisplayTotal}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 min-h-[7rem]">
            {dealerHand.length === 0 ? (
              <div className="text-sm text-emerald-100/60">
                {lang === 'bn' ? 'রাউন্ড শুরু করতে "ডিল করুন" চাপুন' : 'Press Deal Hand to begin'}
              </div>
            ) : (
              dealerHand.map((c, idx) => renderCard(c, phase === 'PLAYER_TURN' && idx === 1, idx))
            )}
          </div>
        </div>

        {/* Center Status Banner */}
        <div className="py-3 px-4 rounded-lg bg-black/25 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-white">
            {message || (lang === 'bn' ? 'নতুন রাউন্ডের জন্য প্রস্তুত' : 'Ready for a new round')}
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

        {/* Player Zone */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-emerald-100/80">
            <span>{lang === 'bn' ? 'আপনার হ্যান্ড' : 'Your Hand'}</span>
            {playerHand.length > 0 && (
              <span className="font-mono tabular-nums font-semibold text-white">{pTotal}</span>
            )}
          </div>
          <div className="flex items-center gap-3 min-h-[7rem] flex-wrap">
            {playerHand.map((c, idx) => renderCard(c, false, idx))}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {(phase === 'READY' || phase === 'SETTLED') && (
            <button
              onClick={startDeal}
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              {phase === 'SETTLED'
                ? lang === 'bn'
                  ? 'আবার খেলুন'
                  : 'Play Again'
                : lang === 'bn'
                ? 'কার্ড ডিল করুন'
                : 'Deal Hand'}
            </button>
          )}

          {phase === 'PLAYER_TURN' && (
            <>
              <button
                onClick={handleHit}
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'bn' ? 'হিট (কার্ড নিন)' : 'Hit'}
              </button>
              <button
                onClick={() => runDealerTurn(playerHand, dealerHand, deck)}
                className="px-5 py-2.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'bn' ? 'স্ট্যান্ড (থামুন)' : 'Stand'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
