import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, getWinRateBias } from '../../utils/botWinRate';
import { RotateCcw, Crosshair, Trophy, Flag, Users, Bot } from 'lucide-react';
import { GameBalanceBadge } from './GameBalanceBadge';

interface CarromClashGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (result: { payout: number; score: number; outcome: 'win' | 'loss' }) => Promise<void>;
}

type PieceType = 'white' | 'black' | 'queen' | 'striker';

interface Ball {
  id: string;
  type: PieceType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  pocketed: boolean;
}

const BOARD_SIZE = 460;
const MARGIN = 26;
const PLAY_MIN = MARGIN;
const PLAY_MAX = BOARD_SIZE - MARGIN;
const CENTER = BOARD_SIZE / 2;
const POCKET_R = 20;
const PUCK_R = 11.5;
const STRIKER_R = 14.5;
const PLAYER_BASELINE_Y = BOARD_SIZE - 78;
const BOT_BASELINE_Y = 78;
const BASELINE_MIN_X = 104;
const BASELINE_MAX_X = BOARD_SIZE - 104;

const POCKETS = [
  { x: MARGIN + 16, y: MARGIN + 16 },
  { x: BOARD_SIZE - MARGIN - 16, y: MARGIN + 16 },
  { x: MARGIN + 16, y: BOARD_SIZE - MARGIN - 16 },
  { x: BOARD_SIZE - MARGIN - 16, y: BOARD_SIZE - MARGIN - 16 },
];

const SEAT_COLORS = [
  'text-emerald-500 border-emerald-500/30 bg-emerald-500/10',
  'text-amber-500 border-amber-500/30 bg-amber-500/10',
  'text-rose-500 border-rose-500/30 bg-rose-500/10',
  'text-sky-500 border-sky-500/30 bg-sky-500/10'
];

function createInitialBalls(strikerY = PLAYER_BASELINE_Y): Ball[] {
  const balls: Ball[] = [
    { id: 'queen', type: 'queen', x: CENTER, y: CENTER, vx: 0, vy: 0, r: PUCK_R, pocketed: false },
  ];

  const innerRadius = PUCK_R * 2.18;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 - Math.PI / 2;
    const type: PieceType = i % 2 === 0 ? 'white' : 'black';
    balls.push({
      id: `${type}_in_${i}`,
      type,
      x: CENTER + Math.cos(angle) * innerRadius,
      y: CENTER + Math.sin(angle) * innerRadius,
      vx: 0,
      vy: 0,
      r: PUCK_R,
      pocketed: false,
    });
  }

  const outerRadius = PUCK_R * 4.25;
  const outerSpecs: Array<{ angle: number; type: PieceType }> = [
    { angle: -Math.PI / 2, type: 'white' },
    { angle: Math.PI / 2, type: 'white' },
    { angle: 0, type: 'black' },
    { angle: Math.PI, type: 'black' },
  ];
  outerSpecs.forEach((spec, idx) => {
    balls.push({
      id: `${spec.type}_out_${idx}`,
      type: spec.type,
      x: CENTER + Math.cos(spec.angle) * outerRadius,
      y: CENTER + Math.sin(spec.angle) * outerRadius,
      vx: 0,
      vy: 0,
      r: PUCK_R,
      pocketed: false,
    });
  });

  balls.push({
    id: 'striker',
    type: 'striker',
    x: CENTER,
    y: strikerY,
    vx: 0,
    vy: 0,
    r: STRIKER_R,
    pocketed: false,
  });

  return balls;
}

export const CarromClashGame: React.FC<CarromClashGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 2,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound,
}) => {
  const isBn = lang === 'bn';
  const isMp = Boolean(multiplayer);
  const mpRoom = multiplayer?.room;
  const mpState = (mpRoom?.gameState || {}) as {
    balls?: Array<{ id: string; type: 'white' | 'black' | 'queen'; x: number; y: number; pocketed: boolean }>;
    scores?: number[];
    queenOwnerSeat?: number;
    queenPendingSeat?: number;
    shotsTaken?: number;
    maxShots?: number;
    lastEvent?: string;
    forfeitedUids?: string[];
  };

  const clampedBotCount = Math.max(2, Math.min(4, botPlayerCount));
  const seatCount = isMp ? mpRoom!.seats.length : clampedBotCount;
  const isFreestyle = seatCount >= 3;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<Ball[]>(createInitialBalls());
  const rafRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const launchShotRef = useRef<((shooterSeat: number, startX: number, angleRad: number, powerPct: number) => void) | null>(null);
  const mountedRef = useRef(true);

  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [phase, setPhase] = useState<'aim' | 'moving' | 'ended'>('aim');
  const [strikerX, setStrikerX] = useState<number>(CENTER);
  const [aimAngleDeg, setAimAngleDeg] = useState<number>(-90);
  const [powerPct, setPowerPct] = useState<number>(72);
  const [scores, setScores] = useState<number[]>(() => Array(clampedBotCount).fill(0));
  const [queenOwnerSeat, setQueenOwnerSeat] = useState<number>(-1);
  const [queenPendingSeat, setQueenPendingSeat] = useState<number>(-1);
  const [shotsTaken, setShotsTaken] = useState<number>(0);
  const [whiteLeft, setWhiteLeft] = useState<number>(5);
  const [blackLeft, setBlackLeft] = useState<number>(5);
  const [timeLeft, setTimeLeft] = useState<number>(20);
  const [statusText, setStatusText] = useState<string>(
    isBn ? 'আপনার চাল — স্ট্রাইকার বসিয়ে শট নিন (সময়: ২০সে)' : 'Your shot — place striker & shoot (20s limit)'
  );
  const [submitting, setSubmitting] = useState(false);
  const [outcomeMsg, setOutcomeMsg] = useState<{ won: boolean; payout: number; winnerLabel: string } | null>(null);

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

  const activeTurnSeat = isMp ? mpRoom!.turnSeat : turnSeat;
  const activeScores = isMp
    ? (Array.isArray(mpState.scores) && mpState.scores.length === seatCount ? mpState.scores : Array(seatCount).fill(0))
    : scores;
  const activeQueenOwner = isMp ? (mpState.queenOwnerSeat ?? -1) : queenOwnerSeat;
  const activeQueenPending = isMp ? (mpState.queenPendingSeat ?? -1) : queenPendingSeat;
  const activeShotsTaken = isMp ? (mpState.shotsTaken ?? 0) : shotsTaken;
  const maxShots = isMp ? (mpState.maxShots ?? Math.max(14, seatCount * 5)) : Math.max(14, seatCount * 5);

  const mySeat = isMp ? multiplayer!.mySeatIndex : 0;
  const myBaselineY = mySeat % 2 === 0 ? PLAYER_BASELINE_Y : BOT_BASELINE_Y;
  const botWinMultiplier = Number(((seatCount === 2 ? 2.3 : seatCount === 3 ? 3.0 : 3.8) * payoutScale).toFixed(2));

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

  const getNextActiveSeat = useCallback(
    (current: number) => {
      for (let off = 1; off <= seatCount; off++) {
        const cand = (current + off) % seatCount;
        if (!isMp || !mpForfeitedSeats.has(cand)) return cand;
      }
      return (current + 1) % seatCount;
    },
    [isMp, mpForfeitedSeats, seatCount]
  );

  const findOpenBaselineX = useCallback((preferredX: number, y: number, currentBalls: Ball[]) => {
    const candidates = [preferredX];
    for (let delta = 12; delta <= 140; delta += 12) {
      candidates.push(Math.min(BASELINE_MAX_X, preferredX + delta));
      candidates.push(Math.max(BASELINE_MIN_X, preferredX - delta));
    }
    for (const cx of candidates) {
      const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, cx));
      const overlaps = currentBalls.some(
        (b) => !b.pocketed && b.type !== 'striker' && Math.hypot(b.x - clamped, b.y - y) < b.r + STRIKER_R + 2
      );
      if (!overlaps) return clamped;
    }
    return CENTER;
  }, []);

  const returnPieceToCenter = useCallback((ball: Ball, allBalls: Ball[]) => {
    ball.pocketed = false;
    ball.vx = 0;
    ball.vy = 0;
    const offsets = [
      { dx: 0, dy: 0 },
      { dx: 26, dy: 0 },
      { dx: -26, dy: 0 },
      { dx: 0, dy: 26 },
      { dx: 0, dy: -26 },
      { dx: 22, dy: 22 },
      { dx: -22, dy: -22 },
    ];
    for (const off of offsets) {
      const tx = CENTER + off.dx;
      const ty = CENTER + off.dy;
      const hit = allBalls.some(
        (other) => other.id !== ball.id && !other.pocketed && Math.hypot(other.x - tx, other.y - ty) < other.r + ball.r + 2
      );
      if (!hit) {
        ball.x = tx;
        ball.y = ty;
        return;
      }
    }
    ball.x = CENTER;
    ball.y = CENTER;
  }, []);

  // Sync remote multiplayer state into ballsRef whenever room turnSeq changes
  useEffect(() => {
    if (!isMp || !mpRoom || phase === 'moving') return;
    if (Array.isArray(mpState.balls) && mpState.balls.length > 0) {
      const baselineY = activeTurnSeat % 2 === 0 ? PLAYER_BASELINE_Y : BOT_BASELINE_Y;
      const synced: Ball[] = mpState.balls.map((sb) => ({
        id: sb.id,
        type: sb.type,
        x: sb.x,
        y: sb.y,
        vx: 0,
        vy: 0,
        r: PUCK_R,
        pocketed: sb.pocketed
      }));
      const openX = findOpenBaselineX(CENTER, baselineY, synced);
      synced.push({
        id: 'striker',
        type: 'striker',
        x: openX,
        y: baselineY,
        vx: 0,
        vy: 0,
        r: STRIKER_R,
        pocketed: false
      });
      ballsRef.current = synced;
      setStrikerX(openX);
      setWhiteLeft(synced.filter((b) => b.type === 'white' && !b.pocketed).length);
      setBlackLeft(synced.filter((b) => b.type === 'black' && !b.pocketed).length);
      setAimAngleDeg(mySeat % 2 === 0 ? -90 : 90);
      if (mpState.lastEvent) setStatusText(mpState.lastEvent);
    }
  }, [activeTurnSeat, findOpenBaselineX, isMp, mpRoom, mpRoom?.turnSeq, mpState.balls, mpState.lastEvent, mySeat, phase]);

  // Reset when botPlayerCount changes in Bot mode
  useEffect(() => {
    if (isMp) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    ballsRef.current = createInitialBalls();
    setTurnSeat(0);
    setPhase('aim');
    setStrikerX(CENTER);
    setAimAngleDeg(-90);
    setPowerPct(72);
    setScores(Array(clampedBotCount).fill(0));
    setQueenOwnerSeat(-1);
    setQueenPendingSeat(-1);
    setShotsTaken(0);
    setWhiteLeft(5);
    setBlackLeft(5);
    setTimeLeft(20);
    setSubmitting(false);
    setOutcomeMsg(null);
    setStatusText(isBn ? 'আপনার চাল — স্ট্রাইকার বসিয়ে শট নিন' : 'Your shot — place striker & strike');
  }, [clampedBotCount, isBn, isMp]);

  const resetGame = () => {
    if (isMp) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    ballsRef.current = createInitialBalls();
    setTurnSeat(0);
    setPhase('aim');
    setStrikerX(CENTER);
    setAimAngleDeg(-90);
    setPowerPct(72);
    setScores(Array(clampedBotCount).fill(0));
    setQueenOwnerSeat(-1);
    setQueenPendingSeat(-1);
    setShotsTaken(0);
    setWhiteLeft(5);
    setBlackLeft(5);
    setTimeLeft(20);
    setSubmitting(false);
    setOutcomeMsg(null);
    setStatusText(isBn ? 'আপনার চাল — স্ট্রাইকার বসিয়ে শট নিন' : 'Your shot — place striker & drag or strike');
  };

  const dragRef = useRef<{ active: boolean; curX: number; curY: number }>({
    active: false,
    curX: CENTER,
    curY: PLAYER_BASELINE_Y,
  });

  const activeTurnSeatRef = useRef(activeTurnSeat);
  activeTurnSeatRef.current = activeTurnSeat;
  const activeQueenOwnerRef = useRef(activeQueenOwner);
  activeQueenOwnerRef.current = activeQueenOwner;
  const activeQueenPendingRef = useRef(activeQueenPending);
  activeQueenPendingRef.current = activeQueenPending;
  const activeScoresRef = useRef(activeScores);
  activeScoresRef.current = activeScores;
  const activeShotsRef = useRef(activeShotsTaken);
  activeShotsRef.current = activeShotsTaken;

  const isMyHumanTurn = isMp
    ? mpRoom?.status === 'playing' && activeTurnSeat === mySeat && phase === 'aim' && !submitting
    : activeTurnSeat === 0 && phase === 'aim' && !outcomeMsg && !submitting;

  // Turn countdown timer (20s per human shot)
  useEffect(() => {
    if (!isMyHumanTurn) return;

    setTimeLeft(20);
    const timerId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          if (launchShotRef.current) {
            const defaultRad = ((mySeat % 2 === 0 ? -90 : 90) * Math.PI) / 180;
            launchShotRef.current(mySeat, strikerX, defaultRad, 52);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isMyHumanTurn, mySeat, strikerX]);

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // Outer Rosewood / Sheesham bevel frame
    const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
    frameGrad.addColorStop(0, '#6c3919');
    frameGrad.addColorStop(0.5, '#46220d');
    frameGrad.addColorStop(1, '#5e3115');
    ctx.fillStyle = frameGrad;
    ctx.beginPath();
    ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 22);
    ctx.fill();

    // Inner brass trim groove
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(11, 11, BOARD_SIZE - 22, BOARD_SIZE - 22, 15);
    ctx.stroke();

    // Polished Birch plywood playing field
    const grad = ctx.createRadialGradient(CENTER, CENTER, 25, CENTER, CENTER, BOARD_SIZE * 0.7);
    grad.addColorStop(0, '#faebca');
    grad.addColorStop(0.65, '#f0d8aa');
    grad.addColorStop(1, '#dfc087');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 12);
    ctx.fill();

    // Subtle woodgrain lines across birch surface
    ctx.save();
    ctx.strokeStyle = 'rgba(139, 90, 43, 0.04)';
    ctx.lineWidth = 1;
    for (let y = PLAY_MIN + 8; y < PLAY_MAX; y += 9) {
      ctx.beginPath();
      ctx.moveTo(PLAY_MIN, y);
      ctx.lineTo(PLAY_MAX, y);
      ctx.stroke();
    }
    ctx.restore();

    // Brass corner studs on rosewood frame
    ctx.fillStyle = '#e8bd70';
    [
      [17, 17],
      [BOARD_SIZE - 17, 17],
      [17, BOARD_SIZE - 17],
      [BOARD_SIZE - 17, BOARD_SIZE - 17],
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ornate Center Star / 8-Point Tournament Compass Rosette
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 49, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 43, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4;
      const aLeft = a0 - 0.19;
      const aRight = a0 + 0.19;
      const outerR = i % 2 === 0 ? 41 : 31;
      ctx.beginPath();
      ctx.moveTo(CENTER, CENTER);
      ctx.lineTo(CENTER + Math.cos(aLeft) * 14, CENTER + Math.sin(aLeft) * 14);
      ctx.lineTo(CENTER + Math.cos(a0) * outerR, CENTER + Math.sin(a0) * outerR);
      ctx.lineTo(CENTER + Math.cos(aRight) * 14, CENTER + Math.sin(aRight) * 14);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(153, 27, 27, 0.24)' : 'rgba(69, 26, 3, 0.2)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(124, 45, 18, 0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 13.5, 0, Math.PI * 2);
    ctx.stroke();

    const drawBaseline = (y: number) => {
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(BASELINE_MIN_X, y - 10);
      ctx.lineTo(BASELINE_MAX_X, y - 10);
      ctx.moveTo(BASELINE_MIN_X, y + 10);
      ctx.lineTo(BASELINE_MAX_X, y + 10);
      ctx.stroke();

      [BASELINE_MIN_X, BASELINE_MAX_X].forEach((cx) => {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(cx, y, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(cx, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, y, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      });
    };
    drawBaseline(BOT_BASELINE_Y);
    drawBaseline(PLAYER_BASELINE_Y);

    ctx.strokeStyle = 'rgba(124, 45, 18, 0.5)';
    ctx.lineWidth = 1.6;
    const arrowCorners = [
      [112, 112, 68, 68],
      [BOARD_SIZE - 112, 112, BOARD_SIZE - 68, 68],
      [112, BOARD_SIZE - 112, 68, BOARD_SIZE - 68],
      [BOARD_SIZE - 112, BOARD_SIZE - 112, BOARD_SIZE - 68, BOARD_SIZE - 68],
    ];
    arrowCorners.forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    });

    POCKETS.forEach((p) => {
      const pGrad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, POCKET_R);
      pGrad.addColorStop(0, '#050302');
      pGrad.addColorStop(0.8, '#1a0e07');
      pGrad.addColorStop(1, '#3d2210');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    const striker = ballsRef.current.find((b) => b.type === 'striker');
    if (striker && !striker.pocketed && phase === 'aim' && activeTurnSeatRef.current === mySeat) {
      const rad = (aimAngleDeg * Math.PI) / 180;
      const lineLen = 50 + powerPct * 1.1;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(striker.x, striker.y);
      ctx.lineTo(striker.x + Math.cos(rad) * lineLen, striker.y + Math.sin(rad) * lineLen);
      ctx.stroke();
      ctx.restore();

      if (dragRef.current.active) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(striker.x, striker.y);
        ctx.lineTo(dragRef.current.curX, dragRef.current.curY);
        ctx.stroke();
      }
    }

    ballsRef.current.forEach((b) => {
      if (b.pocketed) return;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.34)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2.5;

      const coinGrad = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      if (b.type === 'white') {
        coinGrad.addColorStop(0, '#ffffff');
        coinGrad.addColorStop(0.7, '#f7ebd4');
        coinGrad.addColorStop(1, '#d8c298');
        ctx.strokeStyle = '#b99c6b';
      } else if (b.type === 'black') {
        coinGrad.addColorStop(0, '#4b5563');
        coinGrad.addColorStop(0.65, '#1f2937');
        coinGrad.addColorStop(1, '#090d16');
        ctx.strokeStyle = '#030712';
      } else if (b.type === 'queen') {
        coinGrad.addColorStop(0, '#fb7185');
        coinGrad.addColorStop(0.6, '#e11d48');
        coinGrad.addColorStop(1, '#881337');
        ctx.strokeStyle = '#4c0519';
      } else {
        coinGrad.addColorStop(0, '#fef08a');
        coinGrad.addColorStop(0.55, '#f59e0b');
        coinGrad.addColorStop(1, '#92400e');
        ctx.strokeStyle = '#78350f';
      }

      ctx.fillStyle = coinGrad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Lathe-turned concentric carrom rings
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle =
        b.type === 'white'
          ? 'rgba(160, 125, 70, 0.45)'
          : b.type === 'striker'
            ? 'rgba(255, 255, 255, 0.65)'
            : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    });
  }, [aimAngleDeg, mySeat, phase, powerPct]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard, strikerX, whiteLeft, blackLeft, activeTurnSeat, phase]);

  const finishMatchWithWinner = useCallback(
    async (winnerIdx: number, finalScores: number[], nextQueenOwner: number, nextQueenPending: number, nextShots: number, summaryText: string) => {
      if (submitting || outcomeMsg) return;
      setPhase('ended');
      setSubmitting(true);

      if (isMp && multiplayer && mpRoom) {
        const serializedBalls = ballsRef.current
          .filter((b) => b.type !== 'striker')
          .map((b) => ({
            id: b.id,
            type: b.type as 'white' | 'black' | 'queen',
            x: Number(b.x.toFixed(2)),
            y: Number(b.y.toFixed(2)),
            pocketed: b.pocketed
          }));

        const playerScores: Record<string, number> = {};
        mpRoom.seats.forEach((s, idx) => {
          if (!s.isBot) playerScores[s.uid] = Math.max(0, Math.round(finalScores[idx] ?? 0));
        });

        try {
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: winnerIdx,
            finalGameState: {
              balls: serializedBalls,
              scores: finalScores,
              queenOwnerSeat: nextQueenOwner,
              queenPendingSeat: nextQueenPending,
              shotsTaken: nextShots,
              maxShots,
              lastEvent: summaryText,
              forfeitedUids: Array.from(mpForfeitedUids)
            },
            playerScores,
            note: `carrom_clash: ${getSeatLabel(winnerIdx)} won`
          });
        } finally {
          if (mountedRef.current) setSubmitting(false);
        }
        return;
      }

      // Bot Mode
      const won = winnerIdx === 0;
      const payout = won ? Number((stake * botWinMultiplier).toFixed(2)) : 0;
      const whiteRemaining = ballsRef.current.filter((b) => b.type === 'white' && !b.pocketed).length;
      const blackRemaining = ballsRef.current.filter((b) => b.type === 'black' && !b.pocketed).length;
      const score = isFreestyle
        ? Math.max(50, finalScores[0] + (won ? 300 : 0))
        : (5 - whiteRemaining) * 200 + (nextQueenOwner === 0 ? 350 : 0) + blackRemaining * 50;

      setOutcomeMsg({ won, payout, winnerLabel: getSeatLabel(winnerIdx) });
      if (won) soundFx.win();
      else soundFx.lose();

      try {
        await onFinishRound({ payout, score, outcome: won ? 'win' : 'loss' });
      } finally {
        if (mountedRef.current) setSubmitting(false);
      }
    },
    [
      botWinMultiplier,
      getSeatLabel,
      isFreestyle,
      isMp,
      maxShots,
      mpForfeitedUids,
      mpRoom,
      multiplayer,
      onFinishRound,
      outcomeMsg,
      stake,
      submitting
    ]
  );

  const launchShot = useCallback(
    (shooterSeat: number, startX: number, angleRad: number, powerPercent: number) => {
      const striker = ballsRef.current.find((b) => b.type === 'striker');
      if (!striker) return;

      const baselineY = shooterSeat % 2 === 0 ? PLAYER_BASELINE_Y : BOT_BASELINE_Y;
      striker.x = findOpenBaselineX(startX, baselineY, ballsRef.current);
      striker.y = baselineY;
      striker.pocketed = false;
      const speed = 4.2 + (Math.max(15, Math.min(100, powerPercent)) / 100) * 14.5;
      striker.vx = Math.cos(angleRad) * speed;
      striker.vy = Math.sin(angleRad) * speed;

      setPhase('moving');
      soundFx.click();

      const pocketedThisShot: PieceType[] = [];

      const stepPhysics = () => {
        if (!mountedRef.current) return;
        const balls = ballsRef.current;
        const subSteps = 2;

        for (let s = 0; s < subSteps; s++) {
          for (const b of balls) {
            if (b.pocketed) continue;
            b.x += b.vx / subSteps;
            b.y += b.vy / subSteps;

            if (b.x - b.r < PLAY_MIN) {
              b.x = PLAY_MIN + b.r;
              b.vx = Math.abs(b.vx) * 0.85;
            } else if (b.x + b.r > PLAY_MAX) {
              b.x = PLAY_MAX - b.r;
              b.vx = -Math.abs(b.vx) * 0.85;
            }
            if (b.y - b.r < PLAY_MIN) {
              b.y = PLAY_MIN + b.r;
              b.vy = Math.abs(b.vy) * 0.85;
            } else if (b.y + b.r > PLAY_MAX) {
              b.y = PLAY_MAX - b.r;
              b.vy = -Math.abs(b.vy) * 0.85;
            }
          }

          for (let i = 0; i < balls.length; i++) {
            const a = balls[i];
            if (a.pocketed) continue;
            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j];
              if (b.pocketed) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const minDist = a.r + b.r;
              if (dist > 0 && dist < minDist) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;
                a.x -= nx * (overlap * 0.5);
                a.y -= ny * (overlap * 0.5);
                b.x += nx * (overlap * 0.5);
                b.y += ny * (overlap * 0.5);

                const dvx = a.vx - b.vx;
                const dvy = a.vy - b.vy;
                const dot = dvx * nx + dvy * ny;
                if (dot > 0) {
                  const restitution = 0.92;
                  const impulse = dot * restitution;
                  a.vx -= impulse * nx;
                  a.vy -= impulse * ny;
                  b.vx += impulse * nx;
                  b.vy += impulse * ny;
                }
              }
            }
          }

          for (const b of balls) {
            if (b.pocketed) continue;
            for (const p of POCKETS) {
              if (Math.hypot(b.x - p.x, b.y - p.y) < POCKET_R - 2) {
                b.pocketed = true;
                b.vx = 0;
                b.vy = 0;
                pocketedThisShot.push(b.type);
                soundFx.click();
                break;
              }
            }
          }
        }

        let anyMoving = false;
        for (const b of balls) {
          if (b.pocketed) continue;
          b.vx *= 0.976;
          b.vy *= 0.976;
          if (Math.hypot(b.vx, b.vy) < 0.08) {
            b.vx = 0;
            b.vy = 0;
          } else {
            anyMoving = true;
          }
        }

        drawBoard();

        if (anyMoving) {
          rafRef.current = requestAnimationFrame(stepPhysics);
          return;
        }

        // Shot settled
        const nextShots = activeShotsRef.current + 1;
        const strikerFouled = pocketedThisShot.includes('striker');
        const whitePockets = pocketedThisShot.filter((t) => t === 'white').length;
        const blackPockets = pocketedThisShot.filter((t) => t === 'black').length;
        const queenPocketed = pocketedThisShot.includes('queen');
        const ownType: PieceType = shooterSeat === 0 ? 'white' : 'black';
        const validPockets = isFreestyle
          ? whitePockets + blackPockets
          : pocketedThisShot.filter((t) => t === ownType).length;

        if (strikerFouled) {
          const returnType: PieceType = isFreestyle
            ? (balls.some((b) => b.type === 'white' && b.pocketed) ? 'white' : 'black')
            : ownType;
          const toReturn = balls.find((b) => b.type === returnType && b.pocketed);
          if (toReturn) returnPieceToCenter(toReturn, balls);
        }

        let nextQueenOwner = activeQueenOwnerRef.current;
        let nextQueenPending = activeQueenPendingRef.current;

        if (nextQueenPending !== -1 && nextQueenPending !== shooterSeat) {
          const qb = balls.find((b) => b.type === 'queen');
          if (qb) returnPieceToCenter(qb, balls);
          nextQueenPending = -1;
        }

        let queenAwardedThisShot = false;
        if (queenPocketed) {
          if (strikerFouled) {
            const qb = balls.find((b) => b.type === 'queen');
            if (qb) returnPieceToCenter(qb, balls);
            nextQueenOwner = -1;
            nextQueenPending = -1;
          } else if (validPockets > 0) {
            nextQueenOwner = shooterSeat;
            nextQueenPending = -1;
            queenAwardedThisShot = true;
          } else {
            nextQueenPending = shooterSeat;
          }
        } else if (nextQueenPending === shooterSeat) {
          if (validPockets > 0 && !strikerFouled) {
            nextQueenOwner = shooterSeat;
            nextQueenPending = -1;
            queenAwardedThisShot = true;
          } else {
            const qb = balls.find((b) => b.type === 'queen');
            if (qb) returnPieceToCenter(qb, balls);
            nextQueenPending = -1;
          }
        }

        const updatedScores = [...activeScoresRef.current];
        if (isFreestyle) {
          const shotPts = whitePockets * 10 + blackPockets * 20 + (queenAwardedThisShot ? 50 : 0) - (strikerFouled ? 10 : 0);
          updatedScores[shooterSeat] = Math.max(0, (updatedScores[shooterSeat] ?? 0) + shotPts);
        } else {
          // 2P scores reflect pocketed own pucks + Queen bonus
          const remW = balls.filter((b) => b.type === 'white' && !b.pocketed).length;
          const remB = balls.filter((b) => b.type === 'black' && !b.pocketed).length;
          updatedScores[0] = (5 - remW) * 20 + (nextQueenOwner === 0 ? 50 : 0);
          updatedScores[1] = (5 - remB) * 20 + (nextQueenOwner === 1 ? 50 : 0);
        }

        const remWhite = balls.filter((b) => b.type === 'white' && !b.pocketed).length;
        const remBlack = balls.filter((b) => b.type === 'black' && !b.pocketed).length;
        setWhiteLeft(remWhite);
        setBlackLeft(remBlack);
        setScores(updatedScores);
        setQueenOwnerSeat(nextQueenOwner);
        setQueenPendingSeat(nextQueenPending);
        setShotsTaken(nextShots);

        const actorName = getSeatLabel(shooterSeat);
        const eventSummary = strikerFouled
          ? isBn ? `${actorName} ফাউল করেছে!` : `${actorName} fouled!`
          : queenAwardedThisShot
            ? isBn ? `${actorName} কুইন কভার করেছে! (+৫০)` : `${actorName} covered Queen! (+50)`
            : validPockets > 0
              ? isBn ? `${actorName} পকেটে ফেলেছে!` : `${actorName} pocketed a puck!`
              : isBn ? `${actorName} শট নিয়েছে` : `${actorName} took a shot`;

        // Check end conditions
        if (!isFreestyle) {
          if (remWhite === 0 && nextQueenPending !== 0) {
            drawBoard();
            void finishMatchWithWinner(0, updatedScores, nextQueenOwner, nextQueenPending, nextShots, eventSummary);
            return;
          }
          if (remBlack === 0 && nextQueenPending !== 1) {
            drawBoard();
            void finishMatchWithWinner(1, updatedScores, nextQueenOwner, nextQueenPending, nextShots, eventSummary);
            return;
          }
        } else if (remWhite === 0 && remBlack === 0 && nextQueenPending === -1) {
          let bestIdx = 0;
          let bestVal = -1;
          updatedScores.forEach((sc, idx) => {
            if ((!isMp || !mpForfeitedSeats.has(idx)) && sc > bestVal) {
              bestVal = sc;
              bestIdx = idx;
            }
          });
          drawBoard();
          void finishMatchWithWinner(bestIdx, updatedScores, nextQueenOwner, nextQueenPending, nextShots, eventSummary);
          return;
        }

        if (nextShots >= maxShots) {
          let bestIdx = 0;
          let bestVal = -1;
          updatedScores.forEach((sc, idx) => {
            if ((!isMp || !mpForfeitedSeats.has(idx)) && sc > bestVal) {
              bestVal = sc;
              bestIdx = idx;
            }
          });
          drawBoard();
          void finishMatchWithWinner(bestIdx, updatedScores, nextQueenOwner, nextQueenPending, nextShots, eventSummary);
          return;
        }

        const keepTurn = !strikerFouled && (validPockets > 0 || queenPocketed);
        const nextTurn = keepTurn ? shooterSeat : getNextActiveSeat(shooterSeat);

        const nextBaselineY = nextTurn % 2 === 0 ? PLAYER_BASELINE_Y : BOT_BASELINE_Y;
        const openX = findOpenBaselineX(CENTER, nextBaselineY, balls);
        striker.pocketed = false;
        striker.vx = 0;
        striker.vy = 0;
        striker.x = openX;
        striker.y = nextBaselineY;
        setStrikerX(openX);
        setPhase('aim');
        setStatusText(eventSummary);
        drawBoard();

        if (isMp && multiplayer) {
          const serializedBalls = balls
            .filter((b) => b.type !== 'striker')
            .map((b) => ({
              id: b.id,
              type: b.type as 'white' | 'black' | 'queen',
              x: Number(b.x.toFixed(2)),
              y: Number(b.y.toFixed(2)),
              pocketed: b.pocketed
            }));
          void multiplayer.onSyncMove(
            {
              balls: serializedBalls,
              scores: updatedScores,
              queenOwnerSeat: nextQueenOwner,
              queenPendingSeat: nextQueenPending,
              shotsTaken: nextShots,
              maxShots,
              lastEvent: eventSummary,
              forfeitedUids: Array.from(mpForfeitedUids)
            },
            nextTurn
          );
        } else {
          setTurnSeat(nextTurn);
        }
      };

      rafRef.current = requestAnimationFrame(stepPhysics);
    },
    [
      drawBoard,
      findOpenBaselineX,
      finishMatchWithWinner,
      getNextActiveSeat,
      getSeatLabel,
      isBn,
      isFreestyle,
      isMp,
      maxShots,
      mpForfeitedSeats,
      mpForfeitedUids,
      multiplayer,
      returnPieceToCenter
    ]
  );
  launchShotRef.current = launchShot;

  // Bot auto shot (Bot mode seats 1..N, OR Host-controlled Bot seats in Friend Room)
  useEffect(() => {
    if (phase !== 'aim' || outcomeMsg || submitting) return;
    if (isMp) {
      if (!mpRoom || mpRoom.status !== 'playing' || !multiplayer?.isHost) return;
      const seat = mpRoom.seats[activeTurnSeat];
      if (!seat || !seat.isBot) return;
    } else {
      if (activeTurnSeat === 0) return;
    }

    botTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const balls = ballsRef.current;
      const botBaselineY = activeTurnSeat % 2 === 0 ? PLAYER_BASELINE_Y : BOT_BASELINE_Y;
      const targetCandidates = balls.filter(
        (b) =>
          !b.pocketed &&
          (isFreestyle
            ? b.type === 'black' || b.type === 'white' || (b.type === 'queen' && activeQueenOwnerRef.current === -1)
            : b.type === 'black' || (b.type === 'queen' && activeQueenOwnerRef.current === -1))
      );

      let bestX = CENTER;
      let bestAngle = activeTurnSeat % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      let bestScore = -Infinity;

      for (const target of targetCandidates) {
        for (const pocket of POCKETS) {
          const toPocketX = pocket.x - target.x;
          const toPocketY = pocket.y - target.y;
          const distP = Math.hypot(toPocketX, toPocketY) || 1;
          const gx = target.x - (toPocketX / distP) * (PUCK_R + STRIKER_R);
          const gy = target.y - (toPocketY / distP) * (PUCK_R + STRIKER_R);

          if (botBaselineY === BOT_BASELINE_Y && gy <= BOT_BASELINE_Y + 8) continue;
          if (botBaselineY === PLAYER_BASELINE_Y && gy >= PLAYER_BASELINE_Y - 8) continue;

          const startX = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, gx - (gx - CENTER) * 0.25));
          const sx = findOpenBaselineX(startX, botBaselineY, balls);
          const angle = Math.atan2(gy - botBaselineY, gx - sx);
          const alignment =
            ((gx - sx) / (Math.hypot(gx - sx, gy - botBaselineY) || 1)) * (toPocketX / distP) +
            ((gy - botBaselineY) / (Math.hypot(gx - sx, gy - botBaselineY) || 1)) * (toPocketY / distP);
          const score = alignment * 100 - distP * 0.15 + (target.type === 'queen' ? 8 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestX = sx;
            bestAngle = angle;
          }
        }
      }

      if (bestScore === -Infinity && targetCandidates.length > 0) {
        const t = targetCandidates[0];
        bestX = findOpenBaselineX(CENTER, botBaselineY, balls);
        bestAngle = Math.atan2(t.y - botBaselineY, t.x - bestX);
      }

      const bias = isMp ? 0 : getWinRateBias(clampBotWinRate(botWinRatePercent));
      const jitterSpan = bias <= 0 ? Math.max(0.01, 0.08 + bias * 0.07) : 0.08 + bias * 0.36;
      const jitter = (Math.random() - 0.5) * jitterSpan;
      const powerBase = bias <= 0 ? 74 - bias * 10 : 68 - bias * 14;
      launchShot(activeTurnSeat, bestX, bestAngle + jitter, Math.max(35, Math.min(96, powerBase + Math.random() * 14)));
    }, 800);

    return () => {
      if (botTimerRef.current) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [activeTurnSeat, botWinRatePercent, findOpenBaselineX, isFreestyle, isMp, launchShot, mpRoom, multiplayer?.isHost, outcomeMsg, phase, submitting]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  const handleStrikerSlide = (newX: number) => {
    if (!isMyHumanTurn) return;
    const validX = findOpenBaselineX(newX, myBaselineY, ballsRef.current);
    const striker = ballsRef.current.find((b) => b.type === 'striker');
    if (striker) {
      striker.x = validX;
      striker.y = myBaselineY;
    }
    setStrikerX(validX);
    drawBoard();
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: CENTER, y: CENTER };
    const rect = canvas.getBoundingClientRect();
    const scaleX = BOARD_SIZE / rect.width;
    const scaleY = BOARD_SIZE / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMyHumanTurn) return;
    const { x, y } = getCanvasCoords(e);
    dragRef.current = { active: true, curX: x, curY: y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !isMyHumanTurn) return;
    const { x, y } = getCanvasCoords(e);
    dragRef.current.curX = x;
    dragRef.current.curY = y;
    const striker = ballsRef.current.find((b) => b.type === 'striker');
    if (!striker) return;

    const dx = striker.x - x;
    const dy = striker.y - y;
    const pullDist = Math.hypot(dx, dy);
    if (pullDist > 8) {
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      setAimAngleDeg(Math.round(deg));
      setPowerPct(Math.min(100, Math.max(20, Math.round((pullDist / 120) * 100))));
    }
    drawBoard();
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const striker = ballsRef.current.find((b) => b.type === 'striker');
    if (!striker || !isMyHumanTurn) return;
    const dx = striker.x - dragRef.current.curX;
    const dy = striker.y - dragRef.current.curY;
    if (Math.hypot(dx, dy) > 16) {
      const rad = Math.atan2(dy, dx);
      launchShot(mySeat, striker.x, rad, powerPct);
    } else {
      drawBoard();
    }
  };

  const angleMin = mySeat % 2 === 0 ? -170 : 10;
  const angleMax = mySeat % 2 === 0 ? -10 : 170;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col lg:flex-row gap-5 items-center lg:items-start justify-center p-2">
      {/* Canvas Board */}
      <div className="relative w-full max-w-[465px] aspect-square rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.55)] border-2 border-[#8c5229] bg-gradient-to-b from-[#5d3014] to-[#341908] p-2 select-none">
        <canvas
          ref={canvasRef}
          width={BOARD_SIZE}
          height={BOARD_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full rounded-xl cursor-crosshair touch-none"
        />

        {outcomeMsg && !isMp && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-6 text-center z-10 space-y-4">
            <Trophy className={`w-12 h-12 ${outcomeMsg.won ? 'text-emerald-400' : 'text-rose-400'}`} />
            <div>
              <h3 className="text-2xl font-black text-white mb-1">
                {outcomeMsg.won
                  ? isBn ? 'ক্যারম চ্যাম্পিয়ন!' : 'Carrom Victory!'
                  : isBn ? `${outcomeMsg.winnerLabel} জয়ী হয়েছে` : `${outcomeMsg.winnerLabel} Won the Board`}
              </h3>
              <p className="text-sm text-slate-300">
                {outcomeMsg.won
                  ? isBn
                    ? `আপনি জিতেছেন ৳${outcomeMsg.payout.toFixed(2)}`
                    : `You won ৳${outcomeMsg.payout.toFixed(2)}`
                  : isBn
                    ? 'পরের রাউন্ডে আবার চেষ্টা করুন।'
                    : 'Better luck next board.'}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={resetGame}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm transition-colors shadow-lg cursor-pointer flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'আবার খেলুন' : 'Play Again'}
            </button>
          </div>
        )}
      </div>

      {/* Controls & Score Panel */}
      <div className="w-full max-w-[460px] lg:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
              {isMp ? <Users className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              <span>
                {isMp
                  ? isBn ? `ক্যারম রুম (${mpRoom?.roomCode})` : `Carrom Room (${mpRoom?.roomCode})`
                  : isBn ? `ক্যারম (${seatCount}P · ${botWinMultiplier}x)` : `Carrom (${seatCount}P · ${botWinMultiplier}x)`}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {isMp
                ? isBn ? `পট: ৳${mpRoom?.totalPot.toFixed(2)} · শট ${activeShotsTaken}/${maxShots}` : `Pot: ৳${mpRoom?.totalPot.toFixed(2)} · Shot ${activeShotsTaken}/${maxShots}`
                : isBn ? `বাজি: ৳${stake.toFixed(2)} · শট ${activeShotsTaken}/${maxShots}` : `Stake: ৳${stake.toFixed(2)} · Shot ${activeShotsTaken}/${maxShots}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 justify-end">
            <GameBalanceBadge balance={userBalance} lang={lang} tone="adaptive" />
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                isMyHumanTurn ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {isMyHumanTurn ? (isBn ? 'আপনার চাল' : 'Your Turn') : getSeatLabel(activeTurnSeat)}
            </span>
          </div>
        </div>

        {/* Scores / Remaining pucks */}
        {isFreestyle ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: seatCount }).map((_, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-2 text-xs ${SEAT_COLORS[idx % SEAT_COLORS.length]} ${
                  activeTurnSeat === idx ? 'ring-2 ring-amber-400/70' : ''
                }`}
              >
                <div className="font-semibold truncate">{getSeatLabel(idx)}</div>
                <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {activeScores[idx] ?? 0} {isBn ? 'পয়েন্ট' : 'pts'}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isBn ? `সাদা (${getSeatLabel(0)})` : `White (${getSeatLabel(0)})`}
              </p>
              <p className="text-lg font-black text-slate-900 dark:text-white tabular-nums">{whiteLeft}</p>
            </div>
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-2.5">
              <p className="text-[11px] font-semibold text-rose-500">{isBn ? 'কুইন' : 'Queen'}</p>
              <p className="text-xs font-bold text-rose-500 mt-1 truncate">
                {activeQueenOwner !== -1
                  ? getSeatLabel(activeQueenOwner)
                  : activeQueenPending !== -1
                    ? isBn ? 'কভার বাকি' : 'Cover'
                    : isBn ? 'বোর্ডে' : 'Active'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-2.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isBn ? `কালো (${getSeatLabel(1)})` : `Black (${getSeatLabel(1)})`}
              </p>
              <p className="text-lg font-black text-slate-900 dark:text-white tabular-nums">{blackLeft}</p>
            </div>
          </div>
        )}

        <p className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 rounded-xl px-3 py-2">
          {statusText}
        </p>

        {isMyHumanTurn && (
          <div className="flex items-center justify-between text-xs bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 text-amber-600 dark:text-amber-400 font-bold">
            <span>{isBn ? `⏱️ সময় বাকি: ${timeLeft} সে` : `⏱️ Time left: ${timeLeft}s`}</span>
            <span>{mySeat % 2 === 0 ? (isBn ? 'নিচের লাইন' : 'Bottom Line') : (isBn ? 'উপরের লাইন' : 'Top Line')}</span>
          </div>
        )}

        {/* Striker Controls */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <span>{isBn ? 'স্ট্রাইকার অবস্থান' : 'Striker Position'}</span>
              <span className="tabular-nums">{Math.round(strikerX)}px</span>
            </div>
            <input
              type="range"
              min={BASELINE_MIN_X}
              max={BASELINE_MAX_X}
              value={strikerX}
              disabled={!isMyHumanTurn}
              onChange={(e) => handleStrikerSlide(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <span>{isBn ? 'লক্ষ্য কোণ' : 'Aim Angle'}</span>
              <span className="tabular-nums">{aimAngleDeg}°</span>
            </div>
            <input
              type="range"
              min={angleMin}
              max={angleMax}
              value={Math.max(angleMin, Math.min(angleMax, aimAngleDeg))}
              disabled={!isMyHumanTurn}
              onChange={(e) => setAimAngleDeg(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <span>{isBn ? 'শট পাওয়ার' : 'Shot Power'}</span>
              <span className="tabular-nums">{powerPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={powerPct}
              disabled={!isMyHumanTurn}
              onChange={(e) => setPowerPct(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Quick Aim & Power Presets for Effortless 1-Tap Play */}
          {isMyHumanTurn && (
            <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>{isBn ? 'সহজ তাক বাটন:' : 'Quick Aim:'}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAimAngleDeg(mySeat % 2 === 0 ? -135 : 45);
                      drawBoard();
                    }}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-[10px] font-bold transition cursor-pointer"
                  >
                    ↖ {isBn ? 'বাম পকেট' : 'Left'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAimAngleDeg(mySeat % 2 === 0 ? -90 : 90);
                      drawBoard();
                    }}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-[10px] font-bold transition cursor-pointer"
                  >
                    ↑ {isBn ? 'সোজা' : 'Center'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAimAngleDeg(mySeat % 2 === 0 ? -45 : 135);
                      drawBoard();
                    }}
                    className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-[10px] font-bold transition cursor-pointer"
                  >
                    ↗ {isBn ? 'ডান পকেট' : 'Right'}
                  </button>
                </div>
              </div>

              <div className="flex gap-1.5">
                {[45, 75, 100].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPowerPct(p)}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-mono font-bold transition cursor-pointer border ${
                      powerPct === p
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:border-slate-400'
                    }`}
                  >
                    {p}% {isBn ? 'পাওয়ার' : 'Power'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!isMyHumanTurn}
          onClick={() => launchShot(mySeat, strikerX, (aimAngleDeg * Math.PI) / 180, powerPct)}
          className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg active:scale-95"
        >
          <Crosshair className="w-4 h-4" />
          {isMyHumanTurn
            ? isBn ? 'স্ট্রাইক করুন (Strike)' : 'Strike Shot'
            : isBn ? `${getSeatLabel(activeTurnSeat)} খেলছে...` : `${getSeatLabel(activeTurnSeat)} shooting...`}
        </button>

        <div className="flex gap-2">
          {!isMp && (
            <button
              type="button"
              disabled={phase === 'moving' || !!outcomeMsg || submitting}
              onClick={resetGame}
              className="flex-1 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isBn ? 'রিসেট' : 'Reset'}
            </button>
          )}
          <button
            type="button"
            disabled={submitting || !!outcomeMsg}
            onClick={() => {
              if (isMp && multiplayer) {
                setSubmitting(true);
                void multiplayer.onForfeitRoom().finally(() => {
                  if (mountedRef.current) setSubmitting(false);
                });
              } else {
                void finishMatchWithWinner(1, activeScores, activeQueenOwner, activeQueenPending, activeShotsTaken, 'Forfeited');
              }
            }}
            className="flex-1 py-2 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            {isBn ? 'হার মানুন' : 'Forfeit'}
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {isFreestyle
            ? isBn
              ? '৩–৪ প্লেয়ার ফ্রি-স্টাইল: সাদা ১০, কালো ২০, কুইন কভার ৫০ পয়েন্ট! সর্বাধিক পয়েন্ট জিতবে।'
              : '3–4P Freestyle: White +10, Black +20, Queen Cover +50 pts. Highest score wins!'
            : isBn
              ? 'টিপস: বোর্ডে স্ট্রাইকার থেকে পিছনে টেনে ধরেও সরাসরি শট নিতে পারেন।'
              : 'Tip: Pull back directly on the board from the striker to aim and release to strike.'}
        </p>
      </div>
    </div>
  );
};
