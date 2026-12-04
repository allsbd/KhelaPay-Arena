import { GameRoomSeat, MultiplayerGameId } from '../types';

export interface MultiplayerCard {
  suit: '♠' | '♥' | '♦' | '♣';
  rank: string;
  value: number;
}

export function createShuffledDeck(): MultiplayerCard[] {
  const suits: MultiplayerCard['suit'][] = ['♠', '♥', '♦', '♣'];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: MultiplayerCard[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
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

export function calcHandTotal(cards: MultiplayerCard[]): number {
  let total = cards.reduce((acc, c) => acc + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export function buildInitialMultiplayerState(
  gameId: MultiplayerGameId,
  seats: GameRoomSeat[],
  options?: { ludoTokenMode?: 2 | 4 }
): Record<string, unknown> {
  const count = seats.length;

  if (gameId === 'ludo_arena') {
    const tokenMode = options?.ludoTokenMode === 4 ? 4 : 2;
    return {
      tokenMode,
      tokensBySeat: seats.map(() => Array.from({ length: tokenMode }, () => -1)),
      capturesBySeat: seats.map(() => 0),
      lastDice: null,
      awaitingMove: false,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'snakes_ladders') {
    return {
      positions: seats.map(() => 1),
      lastDice: null,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'sholo_guti') {
    const board: number[] = Array(37).fill(-1);
    for (let i = 0; i <= 15; i++) board[i] = 1; // Top seat 1
    for (let i = 21; i <= 36; i++) board[i] = 0; // Bottom seat 0
    return {
      board,
      quietMoves: 0,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'carrom_clash') {
    const BOARD_SIZE = 460;
    const CENTER = BOARD_SIZE / 2;
    const PUCK_R = 11.5;
    const balls: Array<{
      id: string;
      type: 'white' | 'black' | 'queen';
      x: number;
      y: number;
      pocketed: boolean;
    }> = [{ id: 'queen', type: 'queen', x: CENTER, y: CENTER, pocketed: false }];

    const innerR = PUCK_R * 2.18;
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3 - Math.PI / 2;
      const type = i % 2 === 0 ? 'white' : 'black';
      balls.push({
        id: `${type}_in_${i}`,
        type,
        x: Number((CENTER + Math.cos(angle) * innerR).toFixed(2)),
        y: Number((CENTER + Math.sin(angle) * innerR).toFixed(2)),
        pocketed: false
      });
    }
    const outerR = PUCK_R * 4.25;
    const outerSpecs: Array<{ angle: number; type: 'white' | 'black' }> = [
      { angle: -Math.PI / 2, type: 'white' },
      { angle: Math.PI / 2, type: 'white' },
      { angle: 0, type: 'black' },
      { angle: Math.PI, type: 'black' }
    ];
    outerSpecs.forEach((spec, idx) => {
      balls.push({
        id: `${spec.type}_out_${idx}`,
        type: spec.type,
        x: Number((CENTER + Math.cos(spec.angle) * outerR).toFixed(2)),
        y: Number((CENTER + Math.sin(spec.angle) * outerR).toFixed(2)),
        pocketed: false
      });
    });

    return {
      balls,
      scores: seats.map(() => 0),
      queenOwnerSeat: -1,
      queenPendingSeat: -1,
      shotsTaken: 0,
      maxShots: Math.max(12, count * 5),
      lastShot: null,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'cards21') {
    const deck = createShuffledDeck();
    let cursor = 0;
    const hands = seats.map((_, idx) => {
      const cards = [deck[cursor++], deck[cursor++]];
      const total = calcHandTotal(cards);
      return {
        seatIndex: idx,
        cards,
        total,
        status: total === 21 ? 'blackjack' : 'active'
      };
    });
    return {
      deck: deck.slice(cursor),
      hands,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'rummy') {
    const deck = createShuffledDeck().concat(createShuffledDeck().slice(0, 14));
    let cursor = 0;
    const hands = seats.map(() => {
      const cards = deck.slice(cursor, cursor + 10);
      cursor += 10;
      return cards;
    });
    const discardPile = [deck[cursor++]];
    return {
      deck: deck.slice(cursor),
      discardPile,
      hands,
      hasDrawn: false,
      scores: seats.map(() => 0),
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'teen_patti') {
    const deck = createShuffledDeck();
    let cursor = 0;
    const hands = seats.map(() => {
      const cards = deck.slice(cursor, cursor + 3);
      cursor += 3;
      return cards;
    });
    return {
      hands,
      seenSeats: seats.map(() => false),
      packedSeats: seats.map(() => false),
      potUnits: seats.length,
      currentStake: 1,
      currentBetUnit: 2,
      potLimit: seats.length * 32,
      roundsPlayed: 0,
      lastMoverSeat: null,
      pendingSideShow: null,
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'hazari') {
    const deck = createShuffledDeck();
    let cursor = 0;
    const hands = seats.map(() => {
      const cards = deck.slice(cursor, cursor + 9);
      cursor += 9;
      return cards;
    });
    return {
      hands,
      arrangedBySeat: seats.map(() => false),
      triosBySeat: seats.map(() => [] as MultiplayerCard[][]),
      scores: seats.map(() => 0),
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'twenty_nine') {
    const suits: MultiplayerCard['suit'][] = ['♠', '♥', '♦', '♣'];
    const ranks29 = ['J', '9', 'A', '10', 'K', 'Q', '8', '7'];
    const pts29: Record<string, number> = { J: 3, '9': 2, A: 1, '10': 1, K: 0, Q: 0, '8': 0, '7': 0 };
    const deck29: MultiplayerCard[] = [];
    for (const s of suits) {
      for (const r of ranks29) {
        deck29.push({ suit: s, rank: r, value: pts29[r] });
      }
    }
    for (let i = deck29.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck29[i], deck29[j]] = [deck29[j], deck29[i]];
    }
    const hands = [0, 1, 2, 3].map((idx) => deck29.slice(idx * 8, idx * 8 + 8));
    return {
      phase: 'bidding',
      hands,
      highestBid: 16,
      highestBidderSeat: 0,
      passedSeats: [false, false, false, false],
      trumpSuit: '♠',
      trumpRevealed: false,
      currentTrick: [] as { seatIndex: number; card: MultiplayerCard }[],
      trickNumber: 1,
      teamPoints: [0, 0], // Team A (seats 0,2) vs Team B (seats 1,3)
      lastTrick: [] as { seatIndex: number; card: MultiplayerCard }[],
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'call_bridge') {
    const deck = createShuffledDeck();
    const hands = [0, 1, 2, 3].map((idx) => deck.slice(idx * 13, idx * 13 + 13));
    return {
      phase: 'bidding',
      partnershipMode: true,
      hands,
      bids: [-1, -1, -1, -1],
      tricksWon: [0, 0, 0, 0],
      currentTrick: [] as { seatIndex: number; card: MultiplayerCard }[],
      trickNumber: 1,
      lastTrick: [] as { seatIndex: number; card: MultiplayerCard }[],
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'spades_partner') {
    const deck = createShuffledDeck().map((c) => ({ ...c, id: `${c.rank}_${c.suit}` }));
    const hands = [0, 1, 2, 3].map((idx) => deck.slice(idx * 13, idx * 13 + 13));
    return {
      phase: 'bidding',
      hands,
      bids: [null, null, null, null],
      tricksWon: [0, 0, 0, 0],
      spadesBroken: false,
      currentTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      trickNumber: 1,
      lastTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'court_piece') {
    const deck = createShuffledDeck().map((c) => ({ ...c, id: `${c.rank}_${c.suit}` }));
    const fullHands = [0, 1, 2, 3].map((idx) => deck.slice(idx * 13, idx * 13 + 13));
    return {
      phase: 'trump_pick',
      hands: fullHands.map((h) => h.slice(0, 5)),
      reserveHands: fullHands.map((h) => h.slice(5, 13)),
      trumpSuit: '♠',
      teamTricks: [0, 0],
      seatTricks: [0, 0, 0, 0],
      streakTeam: null,
      streakCount: 0,
      currentTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      trickNumber: 1,
      lastTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      lastEvent: '',
      forfeitedUids: []
    };
  }

  if (gameId === 'mendicot') {
    const deck = createShuffledDeck().map((c) => ({ ...c, id: `${c.rank}_${c.suit}` }));
    const hands = [0, 1, 2, 3].map((idx) => deck.slice(idx * 13, idx * 13 + 13));
    return {
      phase: 'playing',
      hands,
      trumpSuit: null,
      teamTens: [[], []],
      teamTricks: [0, 0],
      currentTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      trickNumber: 1,
      lastTrick: [] as { seatIndex: number; card: MultiplayerCard & { id: string } }[],
      lastEvent: '',
      forfeitedUids: []
    };
  }

  // dice_duel
  return {
    round: 1,
    maxRounds: 3,
    totals: seats.map(() => 0),
    rollsPerSeat: seats.map(() => [] as number[]),
    lastDice: [1, 1],
    lastEvent: '',
    forfeitedUids: []
  };
}
