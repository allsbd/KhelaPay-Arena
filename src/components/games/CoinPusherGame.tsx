import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CommissionMode, Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { StallBoothShell } from './StallBoothShell';
import { Coins, Flame, Layers, Pause, Play, Sparkles, TrendingUp, Zap } from 'lucide-react';

export type CoinDropLayers = 8 | 16 | 32;
export type CoinDropRiskMode = 'low' | 'medium' | 'high';

interface CoinPusherGameProps {
  initialBet: number;
  minStake: number;
  maxStake: number;
  stakePresets: number[];
  allowCustomStake: boolean;
  forcePractice?: boolean;
  lang: Language;
  payoutScale: number;
  botWinRatePercent: number;
  userBalance: number;
  commissionRate?: number;
  commissionMode?: CommissionMode;
  onBetChange?: (nextBet: number) => void;
  onDeductDropBet: (params: {
    dropId: string;
    amount: number;
    layers: CoinDropLayers;
    riskMode: CoinDropRiskMode;
  }) => Promise<{ balanceAfter: number }>;
  onSettleDropLanding: (params: {
    dropId: string;
    bet: number;
    grossPayout: number;
    multiplier: number;
    slotIndex: number;
    layers: CoinDropLayers;
    riskMode: CoinDropRiskMode;
    score: number;
  }) => Promise<{ netCredit: number; adminCommission: number; newBalance: number }>;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

interface DropPathStep {
  row: number;
  dir: -1 | 1; // -1 left, +1 right
  pegIndex: number;
}

interface ActiveCoin {
  id: string;
  bet: number;
  layers: CoinDropLayers;
  riskMode: CoinDropRiskMode;
  targetSlot: number;
  multiplier: number;
  steps: DropPathStep[];
  startTime: number;
  stepDurationMs: number;
  settled: boolean;
  deductPromise: Promise<boolean>;
}

interface PegPulse {
  key: string;
  until: number;
}

interface FloatingPopup {
  id: string;
  slotIndex: number;
  layers: CoinDropLayers;
  text: string;
  subText: string;
  isProfit: boolean;
  isJackpot: boolean;
  until: number;
}

interface DropHistoryEntry {
  id: string;
  layers: CoinDropLayers;
  riskMode: CoinDropRiskMode;
  bet: number;
  multiplier: number;
  percent: number;
  payout: number;
  net: number;
  slotIndex: number;
  timestamp: number;
}

function buildSymmetric33(leftHalfAndCenter: number[]): number[] {
  // leftHalfAndCenter has 17 entries: index 0..15 + center(16)
  const right = leftHalfAndCenter.slice(0, 16).reverse();
  return [...leftHalfAndCenter, ...right];
}

const BASE_MULTIPLIERS: Record<CoinDropLayers, Record<CoinDropRiskMode, number[]>> = {
  8: {
    low: [5.6, 2.1, 1.1, 1.0, 0.7, 1.0, 1.1, 2.1, 5.6],
    medium: [13, 3.0, 1.3, 0.7, 0.4, 0.7, 1.3, 3.0, 13],
    high: [29, 4.0, 1.5, 0.3, 0.2, 0.3, 1.5, 4.0, 29]
  },
  16: {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1.0, 0.6, 1.0, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
    medium: [38, 12, 5, 2.5, 1.5, 1.1, 0.7, 0.5, 0.3, 0.5, 0.7, 1.1, 1.5, 2.5, 5, 12, 38],
    high: [50, 22, 8, 3.5, 1.6, 0.8, 0.3, 0.2, 0.15, 0.2, 0.3, 0.8, 1.6, 3.5, 8, 22, 50]
  },
  32: {
    low: buildSymmetric33([25, 12, 6, 3.2, 2.1, 1.6, 1.4, 1.25, 1.15, 1.1, 1.05, 1.0, 0.9, 0.8, 0.75, 0.7, 0.65]),
    medium: buildSymmetric33([50, 24, 12, 6.5, 3.5, 2.2, 1.6, 1.2, 0.9, 0.75, 0.65, 0.55, 0.45, 0.4, 0.35, 0.3, 0.25]),
    high: buildSymmetric33([100, 45, 22, 10, 5, 2.6, 1.4, 0.9, 0.6, 0.4, 0.3, 0.25, 0.2, 0.18, 0.15, 0.12, 0.1])
  }
};

function getMultipliers(layers: CoinDropLayers, riskMode: CoinDropRiskMode, payoutScale: number): number[] {
  const safeScale = Math.max(0.5, Math.min(2.0, payoutScale || 1));
  return BASE_MULTIPLIERS[layers][riskMode].map((m) => {
    const scaled = m * safeScale;
    const rounded = scaled >= 10 ? Math.round(scaled * 10) / 10 : Math.round(scaled * 100) / 100;
    return Math.max(0.1, Math.min(100, rounded));
  });
}

function getSlotColors(mult: number): { fill: string; border: string; text: string; badge: string } {
  if (mult >= 15) {
    return {
      fill: '#be123c',
      border: '#fda4af',
      text: '#fff1f2',
      badge: 'bg-rose-600 text-white border-rose-400'
    };
  }
  if (mult >= 3) {
    return {
      fill: '#d97706',
      border: '#fcd34d',
      text: '#fffbeb',
      badge: 'bg-amber-500 text-slate-950 border-amber-300'
    };
  }
  if (mult >= 1) {
    return {
      fill: '#059669',
      border: '#6ee7b7',
      text: '#ecfdf5',
      badge: 'bg-emerald-600 text-white border-emerald-400'
    };
  }
  return {
    fill: '#334155',
    border: '#64748b',
    text: '#e2e8f0',
    badge: 'bg-slate-700 text-slate-200 border-slate-500'
  };
}

function makeDropId(): string {
  return `cdrop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Generates an organic Plinko bounce sequence starting from center above row 0.
 * Row r has (r + 3) pegs centered horizontally; coin hits center-offset pos at row r,
 * steps -1 or +1 half-spacing, landing cleanly into targetSlot in [0..layers].
 */
function generateCoinPath(layers: CoinDropLayers, botWinRatePercent: number): {
  steps: DropPathStep[];
  targetSlot: number;
} {
  // Subtle symmetric center-pull modulated by botWinRatePercent (0..100, neutral ~50)
  // Higher botWinRate -> slightly stronger pull toward center lower slots; lower -> wider binomial spread
  const clampedBot = Math.max(0, Math.min(100, botWinRatePercent));
  const centerPull = ((clampedBot - 50) / 50) * 0.16; // -0.16 .. +0.16

  const steps: DropPathStep[] = [];
  let rightCount = 0;

  for (let r = 0; r < layers; r++) {
    // Current horizontal offset in half-steps from center before hitting row r:
    // offsetFromCenter = 2 * rightCount - r (negative = left of center, positive = right of center)
    const offset = 2 * rightCount - r;
    let pRight = 0.5;
    if (offset > 0) {
      // Currently right of center -> pull left to center if centerPull > 0
      pRight = Math.max(0.28, Math.min(0.72, 0.5 - centerPull));
    } else if (offset < 0) {
      // Currently left of center -> pull right to center if centerPull > 0
      pRight = Math.max(0.28, Math.min(0.72, 0.5 + centerPull));
    }

    const goRight = Math.random() < pRight;
    const dir: -1 | 1 = goRight ? 1 : -1;
    // Peg index in row r (row r has r + 3 pegs: indices 0..r+2; center peg at r=0 is 1)
    const pegIndex = rightCount + 1;
    steps.push({ row: r, dir, pegIndex });
    if (goRight) rightCount += 1;
  }

  return { steps, targetSlot: rightCount };
}

export const CoinPusherGame: React.FC<CoinPusherGameProps> = ({
  initialBet,
  minStake,
  maxStake,
  stakePresets,
  allowCustomStake,
  forcePractice = false,
  lang,
  payoutScale,
  botWinRatePercent,
  userBalance,
  onBetChange,
  onDeductDropBet,
  onSettleDropLanding,
  onNotifyToast
}) => {
  const isBn = lang === 'bn';

  const [layers, setLayers] = useState<CoinDropLayers>(8);
  const [riskMode, setRiskMode] = useState<CoinDropRiskMode>('medium');
  const [betAmount, setBetAmount] = useState<number>(() => (forcePractice ? 0 : Math.max(0, initialBet)));
  const [customBetInput, setCustomBetInput] = useState<string>('');
  const [autoDrop, setAutoDrop] = useState<boolean>(false);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  // Live session counters
  const [totalDrops, setTotalDrops] = useState<number>(0);
  const [totalWagered, setTotalWagered] = useState<number>(0);
  const [totalWon, setTotalWon] = useState<number>(0);
  const [bestHitMult, setBestHitMult] = useState<number>(0);
  const [airborneCount, setAirborneCount] = useState<number>(0);
  const [pendingHold, setPendingHold] = useState<number>(0);
  const [lastHitSlot, setLastHitSlot] = useState<{ slotIndex: number; layers: CoinDropLayers; until: number } | null>(null);
  const [history, setHistory] = useState<DropHistoryEntry[]>([]);

  // Refs for 60fps canvas animation loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coinsRef = useRef<ActiveCoin[]>([]);
  const pegPulsesRef = useRef<Map<string, number>>(new Map());
  const slotBouncesRef = useRef<Map<number, number>>(new Map());
  const popupsRef = useRef<FloatingPopup[]>([]);
  const pendingHoldRef = useRef<number>(0);
  const latestBalanceRef = useRef<number>(userBalance);
  const betAmountRef = useRef<number>(betAmount);
  const layersRef = useRef<CoinDropLayers>(layers);
  const riskModeRef = useRef<CoinDropRiskMode>(riskMode);
  const hoveredSlotRef = useRef<number | null>(hoveredSlot);
  const payoutScaleRef = useRef<number>(payoutScale);
  const settleRef = useRef(onSettleDropLanding);
  const toastRef = useRef(onNotifyToast);
  const isBnRef = useRef(isBn);

  useEffect(() => {
    latestBalanceRef.current = userBalance;
  }, [userBalance]);

  useEffect(() => {
    hoveredSlotRef.current = hoveredSlot;
  }, [hoveredSlot]);

  useEffect(() => {
    payoutScaleRef.current = payoutScale;
  }, [payoutScale]);

  useEffect(() => {
    settleRef.current = onSettleDropLanding;
    toastRef.current = onNotifyToast;
    isBnRef.current = isBn;
  }, [isBn, onNotifyToast, onSettleDropLanding]);

  useEffect(() => {
    if (forcePractice) {
      setBetAmount(0);
    }
  }, [forcePractice]);

  useEffect(() => {
    betAmountRef.current = betAmount;
  }, [betAmount]);

  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  useEffect(() => {
    riskModeRef.current = riskMode;
  }, [riskMode]);

  const multipliers = useMemo(
    () => getMultipliers(layers, riskMode, payoutScale),
    [layers, riskMode, payoutScale]
  );

  const maxMult = useMemo(() => Math.max(...multipliers), [multipliers]);
  const minMult = useMemo(() => Math.min(...multipliers), [multipliers]);
  const availableSpendable = Math.max(0, Number((userBalance - pendingHold).toFixed(2)));

  const handleSelectBet = (next: number) => {
    if (forcePractice) return;
    const clean = next <= 0 ? 0 : Math.max(minStake, Math.min(maxStake, Math.round(next)));
    soundFx.chip();
    setBetAmount(clean);
    setCustomBetInput('');
    onBetChange?.(clean);
  };

  const handleCustomBetChange = (raw: string) => {
    if (forcePractice) return;
    setCustomBetInput(raw);
    if (!raw.trim()) return;
    const val = Number(raw);
    if (Number.isFinite(val) && val >= 0) {
      const clean = val === 0 ? 0 : Math.max(minStake, Math.min(maxStake, Math.round(val)));
      setBetAmount(clean);
      onBetChange?.(clean);
    }
  };

  const triggerDrop = useCallback(() => {
    const activeBet = forcePractice ? 0 : betAmountRef.current;
    const activeLayers = layersRef.current;
    const activeRisk = riskModeRef.current;

    if (activeBet > 0) {
      if (activeBet < minStake || activeBet > maxStake) {
        onNotifyToast(
          isBn
            ? `বাজি ৳${minStake} থেকে ৳${maxStake}-এর মধ্যে হতে হবে।`
            : `Bet must be between ৳${minStake} and ৳${maxStake}.`,
          'error'
        );
        setAutoDrop(false);
        return;
      }
      const remaining = latestBalanceRef.current - pendingHoldRef.current;
      if (remaining < activeBet) {
        setAutoDrop(false);
        onNotifyToast(
          isBn
            ? `পর্যাপ্ত ব্যালেন্স নেই! প্রতি চাপে ৳${activeBet} প্রয়োজন।`
            : `Insufficient balance! Need ৳${activeBet} per drop.`,
          'error'
        );
        return;
      }
    }

    const dropId = makeDropId();
    const { steps, targetSlot } = generateCoinPath(activeLayers, botWinRatePercent);
    const activeMults = getMultipliers(activeLayers, activeRisk, payoutScale);
    const multiplier = activeMults[targetSlot] ?? 1;
    const stepDurationMs = activeLayers === 8 ? 145 : activeLayers === 16 ? 95 : 58;

    soundFx.chip();

    if (activeBet > 0) {
      pendingHoldRef.current = Number((pendingHoldRef.current + activeBet).toFixed(2));
      setPendingHold(pendingHoldRef.current);
    }

    const deductPromise = onDeductDropBet({
      dropId,
      amount: activeBet,
      layers: activeLayers,
      riskMode: activeRisk
    })
      .then(() => {
        if (activeBet > 0) {
          pendingHoldRef.current = Math.max(0, Number((pendingHoldRef.current - activeBet).toFixed(2)));
          setPendingHold(pendingHoldRef.current);
        }
        return true;
      })
      .catch((err) => {
        if (activeBet > 0) {
          pendingHoldRef.current = Math.max(0, Number((pendingHoldRef.current - activeBet).toFixed(2)));
          setPendingHold(pendingHoldRef.current);
        }
        setAutoDrop(false);
        onNotifyToast(
          err instanceof Error ? err.message : isBn ? 'টাকা কাটা সম্ভব হয়নি।' : 'Failed to deduct drop bet.',
          'error'
        );
        return false;
      });

    coinsRef.current.push({
      id: dropId,
      bet: activeBet,
      layers: activeLayers,
      riskMode: activeRisk,
      targetSlot,
      multiplier,
      steps,
      startTime: performance.now(),
      stepDurationMs,
      settled: false,
      deductPromise
    });

    setAirborneCount(coinsRef.current.length);
  }, [
    botWinRatePercent,
    forcePractice,
    isBn,
    maxStake,
    minStake,
    onDeductDropBet,
    onNotifyToast,
    payoutScale
  ]);

  // Auto-Drop loop
  useEffect(() => {
    if (!autoDrop) return;
    const intervalMs = layers === 32 ? 320 : 380;
    const timer = window.setInterval(() => {
      if (coinsRef.current.length >= 18) return; // safety cap on simultaneous particles
      triggerDrop();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoDrop, layers, triggerDrop]);

  // Stop auto-drop on unmount
  useEffect(() => {
    return () => {
      setAutoDrop(false);
    };
  }, []);

  // Main 60fps Canvas Render + Landing Handler
  useEffect(() => {
    let rafId = 0;

    const getBoardGeom = (width: number, height: number, boardLayers: CoinDropLayers) => {
      const topPad = 48;
      const bottomSlotHeight = boardLayers === 32 ? 42 : 46;
      const bottomPad = bottomSlotHeight + 18;
      const usableHeight = height - topPad - bottomPad;
      const rowDy = usableHeight / (boardLayers + 0.5);
      // Max pegs in bottom row = boardLayers + 2
      const maxCols = boardLayers + 2;
      const sidePad = boardLayers === 32 ? 16 : 26;
      const pegDx = (width - sidePad * 2) / (maxCols - 1);
      const pegRadius = boardLayers === 32 ? Math.max(2.3, pegDx * 0.2) : boardLayers === 16 ? Math.max(3.6, pegDx * 0.19) : Math.max(5.2, pegDx * 0.17);
      const coinRadius = boardLayers === 32 ? Math.max(4.4, pegDx * 0.34) : boardLayers === 16 ? Math.max(6.8, pegDx * 0.31) : Math.max(9.5, pegDx * 0.28);
      const centerX = width / 2;
      const slotTopY = topPad + boardLayers * rowDy + 6;
      return {
        topPad,
        bottomSlotHeight,
        rowDy,
        pegDx,
        pegRadius,
        coinRadius,
        centerX,
        slotTopY
      };
    };

    const getPegPos = (
      row: number,
      pegIndex: number,
      geom: ReturnType<typeof getBoardGeom>
    ) => {
      const countInRow = row + 3;
      const offsetFromRowCenter = pegIndex - (countInRow - 1) / 2;
      return {
        x: geom.centerX + offsetFromRowCenter * geom.pegDx,
        y: geom.topPad + (row + 0.8) * geom.rowDy
      };
    };

    const handleLanding = async (coin: ActiveCoin) => {
      const deductedOk = await coin.deductPromise;
      if (!deductedOk) return;

      const grossPayout =
        coin.bet > 0 ? Number(Math.min(100000, coin.bet * coin.multiplier).toFixed(2)) : 0;
      const scoreVal = Math.max(10, Math.round(coin.multiplier * 100));

      try {
        const settled = await settleRef.current({
          dropId: coin.id,
          bet: coin.bet,
          grossPayout,
          multiplier: coin.multiplier,
          slotIndex: coin.targetSlot,
          layers: coin.layers,
          riskMode: coin.riskMode,
          score: scoreVal
        });

        const credited = coin.bet > 0 ? settled.netCredit : 0;
        const net = coin.bet > 0 ? Number((credited - coin.bet).toFixed(2)) : 0;

        setTotalDrops((d) => d + 1);
        setTotalWagered((w) => Number((w + coin.bet).toFixed(2)));
        setTotalWon((w) => Number((w + credited).toFixed(2)));
        setBestHitMult((b) => Math.max(b, coin.multiplier));
        setLastHitSlot({ slotIndex: coin.targetSlot, layers: coin.layers, until: performance.now() + 950 });

        setHistory((prev) => [
          {
            id: coin.id,
            layers: coin.layers,
            riskMode: coin.riskMode,
            bet: coin.bet,
            multiplier: coin.multiplier,
            percent: Math.round(coin.multiplier * 100),
            payout: credited,
            net,
            slotIndex: coin.targetSlot,
            timestamp: Date.now()
          },
          ...prev.slice(0, 19)
        ]);

        popupsRef.current.push({
          id: coin.id,
          slotIndex: coin.targetSlot,
          layers: coin.layers,
          text: coin.bet > 0 ? `+৳${credited.toFixed(credited >= 10 ? 1 : 2)}` : `${coin.multiplier}x`,
          subText: `${coin.multiplier}x (${Math.round(coin.multiplier * 100)}%)`,
          isProfit: coin.multiplier >= 1,
          isJackpot: coin.multiplier >= 5,
          until: performance.now() + 1350
        });

        if (coin.multiplier >= 5) {
          soundFx.win();
        } else if (coin.multiplier >= 1) {
          soundFx.cash();
        } else {
          soundFx.click();
        }
      } catch (err) {
        toastRef.current(
          err instanceof Error
            ? err.message
            : isBnRef.current ? 'পেআউট সেটেলমেন্টে সমস্যা হয়েছে।' : 'Drop settlement error.',
          'error'
        );
      }
    };

    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || 680;
        const cssH = canvas.clientHeight || 480;
        if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
          canvas.width = Math.round(cssW * dpr);
          canvas.height = Math.round(cssH * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // 1. Arcade Cabinet Gradient Background
          const bgGrad = ctx.createRadialGradient(cssW / 2, cssH * 0.28, 20, cssW / 2, cssH * 0.55, cssW * 0.78);
          bgGrad.addColorStop(0, '#12223a');
          bgGrad.addColorStop(0.55, '#0b1526');
          bgGrad.addColorStop(1, '#060c17');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, cssW, cssH);

          // Subtle radial grid glow behind pyramid
          const activeBoardLayers = layersRef.current;
          const activeMults = getMultipliers(activeBoardLayers, riskModeRef.current, payoutScaleRef.current);
          const geom = getBoardGeom(cssW, cssH, activeBoardLayers);

          // 2. Top-Center Golden Dropper Funnel
          const funnelW = 46;
          ctx.save();
          const funnelGrad = ctx.createLinearGradient(geom.centerX - funnelW / 2, 4, geom.centerX + funnelW / 2, 34);
          funnelGrad.addColorStop(0, '#f59e0b');
          funnelGrad.addColorStop(0.5, '#fde68a');
          funnelGrad.addColorStop(1, '#b45309');
          ctx.fillStyle = funnelGrad;
          ctx.beginPath();
          ctx.moveTo(geom.centerX - funnelW / 2, 6);
          ctx.lineTo(geom.centerX + funnelW / 2, 6);
          ctx.lineTo(geom.centerX + 13, 30);
          ctx.lineTo(geom.centerX - 13, 30);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Funnel drop indicator arrow
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▼ DROP', geom.centerX, 17);
          ctx.restore();

          // 3. Draw Pyramid Pegs
          for (let r = 0; r < activeBoardLayers; r++) {
            const countInRow = r + 3;
            for (let p = 0; p < countInRow; p++) {
              const pos = getPegPos(r, p, geom);
              const pulseKey = `${activeBoardLayers}_${r}_${p}`;
              const pulseUntil = pegPulsesRef.current.get(pulseKey) || 0;
              const isPulsing = pulseUntil > now;

              if (isPulsing) {
                const alpha = Math.max(0, (pulseUntil - now) / 260);
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, geom.pegRadius * 2.4, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(251, 191, 36, ${0.42 * alpha})`;
                ctx.fill();
              }

              ctx.beginPath();
              ctx.arc(pos.x, pos.y, geom.pegRadius, 0, Math.PI * 2);
              ctx.fillStyle = isPulsing ? '#fde047' : '#e2e8f0';
              ctx.fill();

              if (activeBoardLayers <= 16) {
                ctx.strokeStyle = isPulsing ? '#f59e0b' : 'rgba(148,163,184,0.45)';
                ctx.lineWidth = 1;
                ctx.stroke();
              }
            }
          }

          // 4. Draw Bottom Multiplier & Percentage Pockets
          const slotCount = activeBoardLayers + 1;
          const slotSpan = geom.pegDx;
          const slotGap = activeBoardLayers === 32 ? 1.5 : activeBoardLayers === 16 ? 2.5 : 4;
          const slotW = Math.max(6, slotSpan - slotGap);

          for (let s = 0; s < slotCount; s++) {
            const mult = activeMults[s] ?? 1;
            const colors = getSlotColors(mult);
            const slotCenterX = geom.centerX + (s - (slotCount - 1) / 2) * slotSpan;
            const bounceUntil = slotBouncesRef.current.get(s) || 0;
            const bounceOffset = bounceUntil > now ? Math.sin(((bounceUntil - now) / 240) * Math.PI) * 5 : 0;
            const isHovered = hoveredSlotRef.current === s;

            const sx = slotCenterX - slotW / 2;
            const sy = geom.slotTopY + bounceOffset;
            const sh = geom.bottomSlotHeight - 4;
            const rad = activeBoardLayers === 32 ? 3 : 6;

            ctx.save();
            ctx.beginPath();
            ctx.roundRect(sx, sy, slotW, sh, rad);
            ctx.fillStyle = colors.fill;
            ctx.fill();
            ctx.lineWidth = isHovered || bounceUntil > now ? 2 : 1;
            ctx.strokeStyle = isHovered || bounceUntil > now ? '#fde047' : colors.border;
            ctx.stroke();

            if (activeBoardLayers === 8) {
              ctx.fillStyle = colors.text;
              ctx.font = 'bold 12px ui-monospace, monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`${mult}x`, slotCenterX, sy + sh * 0.36);
              ctx.font = '600 9.5px ui-monospace, monospace';
              ctx.fillStyle = 'rgba(255,255,255,0.85)';
              ctx.fillText(`${Math.round(mult * 100)}%`, slotCenterX, sy + sh * 0.72);
            } else if (activeBoardLayers === 16) {
              ctx.fillStyle = colors.text;
              ctx.font = 'bold 9.5px ui-monospace, monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(`${mult}x`, slotCenterX, sy + sh * 0.36);
              ctx.font = '600 7.5px ui-monospace, monospace';
              ctx.fillStyle = 'rgba(255,255,255,0.82)';
              ctx.fillText(`${Math.round(mult * 100)}%`, slotCenterX, sy + sh * 0.72);
            } else {
              // 32 layers (33 compact slots) — crisp vertical text + color coding
              ctx.fillStyle = colors.text;
              ctx.font = 'bold 8px ui-monospace, monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.save();
              ctx.translate(slotCenterX, sy + sh / 2);
              ctx.rotate(-Math.PI / 2);
              ctx.fillText(`${mult}x`, 0, 0);
              ctx.restore();
            }
            ctx.restore();
          }

          // 5. Update & Render Falling Gold Coins
          const remainingCoins: ActiveCoin[] = [];
          for (const coin of coinsRef.current) {
            // Only render coins matching current layer geometry smoothly; if user switched layers mid-flight, settle gracefully
            const coinGeom =
              coin.layers === activeBoardLayers ? geom : getBoardGeom(cssW, cssH, coin.layers);
            const elapsed = Math.max(0, now - coin.startTime);
            const entryMs = 90;

            let cx = coinGeom.centerX;
            let cy = 22;
            let rot = elapsed * 0.012;

            if (elapsed < entryMs) {
              const t = elapsed / entryMs;
              const firstPeg = getPegPos(0, 1, coinGeom);
              cx = coinGeom.centerX;
              cy = 24 + (firstPeg.y - coinGeom.pegRadius - coinGeom.coinRadius - 24) * (t * t);
            } else {
              const bounceElapsed = elapsed - entryMs;
              const totalBounceMs = coin.steps.length * coin.stepDurationMs;

              if (bounceElapsed >= totalBounceMs) {
                // Coin reached bottom slot!
                if (!coin.settled) {
                  coin.settled = true;
                  if (coin.layers === activeBoardLayers) {
                    slotBouncesRef.current.set(coin.targetSlot, now + 240);
                  }
                  void handleLanding(coin);
                }
                continue;
              }

              const stepIdx = Math.min(coin.steps.length - 1, Math.floor(bounceElapsed / coin.stepDurationMs));
              const stepLocalT = (bounceElapsed - stepIdx * coin.stepDurationMs) / coin.stepDurationMs;
              const step = coin.steps[stepIdx];
              const hitPeg = getPegPos(step.row, step.pegIndex, coinGeom);

              // Trigger peg flash right at start of step
              if (stepLocalT < 0.25 && coin.layers === activeBoardLayers) {
                const key = `${coin.layers}_${step.row}_${step.pegIndex}`;
                if (!pegPulsesRef.current.has(key) || (pegPulsesRef.current.get(key) || 0) < now) {
                  pegPulsesRef.current.set(key, now + 240);
                }
              }

              const startX = hitPeg.x;
              const startY = hitPeg.y - coinGeom.pegRadius - coinGeom.coinRadius * 0.85;
              let endX: number;
              let endY: number;

              if (stepIdx + 1 < coin.steps.length) {
                const nextStep = coin.steps[stepIdx + 1];
                const nextPeg = getPegPos(nextStep.row, nextStep.pegIndex, coinGeom);
                endX = nextPeg.x;
                endY = nextPeg.y - coinGeom.pegRadius - coinGeom.coinRadius * 0.85;
              } else {
                const slotCountCoin = coin.layers + 1;
                endX = coinGeom.centerX + (coin.targetSlot - (slotCountCoin - 1) / 2) * coinGeom.pegDx;
                endY = coinGeom.slotTopY + 6;
              }

              // Parabolic arc bounce
              const easeX = stepLocalT;
              cx = startX + (endX - startX) * easeX;
              const linearY = startY + (endY - startY) * (stepLocalT * stepLocalT * 0.65 + stepLocalT * 0.35);
              const hopLift = Math.sin(Math.PI * stepLocalT) * (coinGeom.rowDy * 0.36);
              cy = linearY - hopLift;
              rot += step.dir * stepLocalT * 2.2;
            }

            // Draw coin with specular highlight
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);

            // Outer glow
            ctx.beginPath();
            ctx.arc(0, 0, coinGeom.coinRadius * 1.45, 0, Math.PI * 2);
            ctx.fillStyle = coin.bet > 0 ? 'rgba(251, 191, 36, 0.25)' : 'rgba(56, 189, 248, 0.22)';
            ctx.fill();

            const cGrad = ctx.createRadialGradient(-coinGeom.coinRadius * 0.3, -coinGeom.coinRadius * 0.3, 1, 0, 0, coinGeom.coinRadius);
            if (coin.bet > 0) {
              cGrad.addColorStop(0, '#fef08a');
              cGrad.addColorStop(0.65, '#f59e0b');
              cGrad.addColorStop(1, '#b45309');
            } else {
              cGrad.addColorStop(0, '#bae6fd');
              cGrad.addColorStop(0.65, '#0ea5e9');
              cGrad.addColorStop(1, '#0369a1');
            }
            ctx.beginPath();
            ctx.arc(0, 0, coinGeom.coinRadius, 0, Math.PI * 2);
            ctx.fillStyle = cGrad;
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = coin.bet > 0 ? '#fde68a' : '#e0f2fe';
            ctx.stroke();

            if (coinGeom.coinRadius >= 6.5) {
              ctx.fillStyle = '#78350f';
              ctx.font = `bold ${Math.round(coinGeom.coinRadius * 1.05)}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('৳', 0, 0.5);
            }
            ctx.restore();

            remainingCoins.push(coin);
          }

          if (remainingCoins.length !== coinsRef.current.length) {
            coinsRef.current = remainingCoins;
            setAirborneCount(remainingCoins.length);
          } else {
            coinsRef.current = remainingCoins;
          }

          // 6. Floating Payout Popups
          const alivePopups: FloatingPopup[] = [];
          for (const pop of popupsRef.current) {
            if (pop.until <= now) continue;
            const progress = 1 - (pop.until - now) / 1350;
            const popGeom = pop.layers === activeBoardLayers ? geom : getBoardGeom(cssW, cssH, pop.layers);
            const popSlots = pop.layers + 1;
            const px = Math.max(46, Math.min(cssW - 46, popGeom.centerX + (pop.slotIndex - (popSlots - 1) / 2) * popGeom.pegDx));
            const py = popGeom.slotTopY - 12 - progress * 44;
            const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = `bold ${pop.isJackpot ? 13 : 11}px ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.fillStyle = pop.isJackpot ? '#fde047' : pop.isProfit ? '#34d399' : '#cbd5e1';
            ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
            ctx.lineWidth = 3;
            ctx.strokeText(pop.text, px, py);
            ctx.fillText(pop.text, px, py);
            ctx.font = '600 9px ui-monospace, monospace';
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(pop.subText, px, py + 12);
            ctx.restore();

            alivePopups.push(pop);
          }
          popupsRef.current = alivePopups;

          // Cleanup expired peg pulses
          for (const [k, until] of pegPulsesRef.current.entries()) {
            if (until <= now) pegPulsesRef.current.delete(k);
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      for (const coin of coinsRef.current) {
        if (!coin.settled) {
          coin.settled = true;
          void coin.deductPromise.then((ok) => {
            if (!ok) return;
            const grossPayout =
              coin.bet > 0 ? Number(Math.min(100000, coin.bet * coin.multiplier).toFixed(2)) : 0;
            const scoreVal = Math.max(10, Math.round(coin.multiplier * 100));
            return settleRef.current({
              dropId: coin.id,
              bet: coin.bet,
              grossPayout,
              multiplier: coin.multiplier,
              slotIndex: coin.targetSlot,
              layers: coin.layers,
              riskMode: coin.riskMode,
              score: scoreVal
            }).catch(() => {});
          });
        }
      }
    };
  }, []);

  const netProfit = Number((totalWon - totalWagered).toFixed(2));
  const cleanPresets = useMemo(() => {
    const base = stakePresets.filter((s) => s > 0 && s >= minStake && s <= maxStake);
    if (base.length === 0) {
      return [minStake, Math.min(maxStake, minStake * 5), Math.min(maxStake, minStake * 10), Math.min(maxStake, minStake * 25)].filter(
        (v, i, arr) => v >= minStake && arr.indexOf(v) === i
      );
    }
    return base.slice(0, 6);
  }, [maxStake, minStake, stakePresets]);

  const canDrop = forcePractice || betAmount === 0 || availableSpendable >= betAmount;

  return (
    <StallBoothShell
      title={isBn ? 'কয়েন ড্রপ বোর্ড (Plinko Pro)' : 'Coin Drop Board (Plinko Pro)'}
      subtitle={
        isBn
          ? 'উপরের মাঝখান থেকে কয়েন ফেলুন · ৮/১৬/৩২ লেয়ার · প্রতি চাপে বাজি কাটবে ও নিচে পড়লেই টাকা যোগ হবে'
          : 'Drop from top center · 8 / 16 / 32 layers · Per-tap bet deduction & instant payout on landing'
      }
      theme="amber_wood"
      gameId="coin_pusher"
      stake={betAmount}
      maxMult={maxMult}
      userBalance={availableSpendable}
      lang={lang}
      rightStats={
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-amber-400/25 text-amber-200">
            {isBn ? 'ড্রপ:' : 'Drops:'} <strong>{totalDrops}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-black/45 border border-emerald-400/25 text-emerald-300">
            {isBn ? 'জয়:' : 'Won:'} <strong>৳{totalWon.toFixed(2)}</strong>
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg bg-black/45 border ${
              netProfit >= 0 ? 'border-emerald-400/30 text-emerald-300' : 'border-rose-400/30 text-rose-300'
            }`}
          >
            {isBn ? 'নিট:' : 'Net:'}{' '}
            <strong>
              {netProfit >= 0 ? '+' : ''}৳{netProfit.toFixed(2)}
            </strong>
          </span>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Main Interactive Plinko Canvas */}
        <div
          onClick={triggerDrop}
          className="relative rounded-2xl overflow-hidden border border-amber-500/30 bg-slate-950 shadow-inner cursor-pointer select-none"
          title={isBn ? 'কয়েন ফেলতে বোর্ডে ক্লিক করুন' : 'Tap board to drop a coin'}
        >
          <canvas
            ref={canvasRef}
            className={`w-full block ${
              layers === 32 ? 'h-[430px] sm:h-[520px]' : layers === 16 ? 'h-[380px] sm:h-[460px]' : 'h-[340px] sm:h-[400px]'
            }`}
          />

          {/* Top-left subtle info badge */}
          <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-700/80 text-[10px] font-mono text-amber-300">
              {layers} {isBn ? 'লেয়ার' : 'Layers'} · {riskMode.toUpperCase()}
            </span>
            {bestHitMult > 0 && (
              <span className="px-2 py-0.5 rounded bg-emerald-950/85 border border-emerald-500/40 text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" />
                {isBn ? 'সেরা:' : 'Best:'} {bestHitMult}x
              </span>
            )}
          </div>

          {/* Top-right continuous mode pill */}
          <div className="pointer-events-none absolute top-2.5 right-3">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-mono text-emerald-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {isBn ? 'লাইভ কন্টিনিউ মোড' : 'Continuous Live'}
            </span>
          </div>
        </div>

        {/* Interactive Multiplier & Percentage Payout Table (essential for 16 & 32 layers readability) */}
        <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">
              {isBn
                ? `নিচের ${multipliers.length}টি স্লটের গুণ (x) ও পার্সেন্ট (%) তালিকা:`
                : `Bottom ${multipliers.length} Slots Multiplier (x) & Percentage (%) Map:`}
            </span>
            <span className="font-mono text-amber-300">
              {betAmount > 0 ? `${isBn ? 'প্রতি ড্রপ:' : 'Bet:'} ৳${betAmount}` : isBn ? 'ফ্রি মোড' : 'Free'}
            </span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {multipliers.map((mult, idx) => {
              const colors = getSlotColors(mult);
              const pct = Math.round(mult * 100);
              const isLastHit = lastHitSlot && lastHitSlot.layers === layers && lastHitSlot.slotIndex === idx;
              return (
                <div
                  key={`${layers}_${riskMode}_${idx}`}
                  onMouseEnter={() => setHoveredSlot(idx)}
                  onMouseLeave={() => setHoveredSlot(null)}
                  className={`shrink-0 min-w-[46px] px-1.5 py-1 rounded-lg border text-center font-mono transition-transform ${colors.badge} ${
                    isLastHit ? 'ring-2 ring-yellow-300 scale-105' : ''
                  }`}
                >
                  <div className="text-[11px] font-extrabold leading-tight">{mult}x</div>
                  <div className="text-[9px] opacity-90 leading-tight">{pct}%</div>
                </div>
              );
            })}
          </div>
        </div>

          <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3">
            {/* Layer + Multiplier Risk Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Layer Selector (8 / 16 / 32 Layers) */}
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isBn ? 'লেয়ার / পিন সারি নির্বাচন:' : 'Select Pyramid Layers:'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {layers + 1} {isBn ? 'টি পকেট' : 'Slots'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([8, 16, 32] as CoinDropLayers[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        setLayers(l);
                      }}
                      className={`py-2 px-2 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                        layers === l
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-500/60'
                      }`}
                    >
                      {l} {isBn ? 'লেয়ার' : 'Layers'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Multiplier Percentage Risk System */}
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isBn ? 'গুণের সিস্টেম (পার্সেন্ট/রিস্ক):' : 'Multiplier System (Risk Tier):'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    {minMult}x – {maxMult}x ({Math.round(maxMult * 100)}%)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', bn: 'নিরাপদ (Low)', en: 'Low Risk' },
                      { id: 'medium', bn: 'মাঝারি (Med)', en: 'Medium' },
                      { id: 'high', bn: 'হাই জ্যাকপট', en: 'High Jackpot' }
                    ] as { id: CoinDropRiskMode; bn: string; en: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        setRiskMode(mode.id);
                      }}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        riskMode === mode.id
                          ? mode.id === 'high'
                            ? 'bg-rose-600 text-white border-rose-400 shadow-md'
                            : mode.id === 'medium'
                              ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                              : 'bg-sky-600 text-white border-sky-400 shadow-md'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {isBn ? mode.bn : mode.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Per-Drop Bet Selector + Primary Drop Controls */}
            <div className="p-3.5 rounded-xl bg-slate-900/95 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>
                    {forcePractice
                      ? isBn ? 'ফ্রি প্র্যাকটিস মোড (টাকা কাটবে না)' : 'Free Practice Mode (No deduction)'
                      : isBn ? 'প্রতি চাপে (ড্রপ) বাজির পরিমাণ:' : 'Bet Amount Per Drop:'}
                  </span>
                </span>
                <span className="font-mono text-xs text-amber-300 font-bold">
                  {betAmount > 0
                    ? isBn
                      ? `প্রতি চাপে ৳${betAmount} কাটবে · সর্বোচ্চ জয় ৳${Math.min(100000, betAmount * maxMult).toFixed(0)}`
                      : `৳${betAmount}/drop · Max Win ৳${Math.min(100000, betAmount * maxMult).toFixed(0)}`
                    : isBn ? 'ফ্রি (৳০)' : 'Free (৳0)'}
                </span>
              </div>

              {!forcePractice && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectBet(0)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                      betAmount === 0
                        ? 'bg-sky-600 text-white border-sky-400'
                        : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-sky-500'
                    }`}
                  >
                    {isBn ? 'ফ্রি ৳০' : 'Free ৳0'}
                  </button>
                  {cleanPresets.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleSelectBet(amt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                        betAmount === amt && !customBetInput
                          ? 'bg-emerald-600 text-white border-emerald-400'
                          : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      ৳{amt}
                    </button>
                  ))}
                  {betAmount > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSelectBet(Math.max(minStake, Math.floor(betAmount / 2)))}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-slate-950 text-slate-300 border border-slate-700 hover:border-amber-400 cursor-pointer"
                      >
                        ½x
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectBet(Math.min(maxStake, betAmount * 2))}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-slate-950 text-slate-300 border border-slate-700 hover:border-amber-400 cursor-pointer"
                      >
                        2x
                      </button>
                    </>
                  )}
                  {allowCustomStake && (
                    <div className="relative flex-1 min-w-[110px] max-w-[150px]">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">৳</span>
                      <input
                        type="number"
                        min={0}
                        max={maxStake}
                        value={customBetInput || (betAmount > 0 ? betAmount : '')}
                        onChange={(e) => handleCustomBetChange(e.target.value)}
                        placeholder={isBn ? 'কাস্টম' : 'Custom'}
                        className="w-full pl-6 pr-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono font-bold text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Main Continuous Drop & Auto-Drop Action Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={triggerDrop}
                  disabled={!canDrop}
                  className={`flex-1 py-3.5 px-6 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer active:scale-98 ${
                    canDrop
                      ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 shadow-amber-500/25'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed shadow-none'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                  <span>
                    {betAmount > 0
                      ? isBn
                        ? `কয়েন ড্রপ করুন (-৳${betAmount})`
                        : `DROP COIN (-৳${betAmount})`
                      : isBn
                        ? 'ফ্রি কয়েন ড্রপ করুন'
                        : 'DROP FREE COIN'}
                  </span>
                  {airborneCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-slate-950/20 font-mono text-xs">
                      {airborneCount} {isBn ? 'চলমান' : 'live'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setAutoDrop((prev) => !prev);
                  }}
                  disabled={!autoDrop && !canDrop}
                  className={`py-3.5 px-5 rounded-xl font-bold text-xs sm:text-sm border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    autoDrop
                      ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-400 shadow-lg shadow-rose-600/25'
                      : 'bg-slate-950 hover:bg-slate-800 text-emerald-300 border-emerald-500/40 disabled:opacity-40'
                  }`}
                >
                  {autoDrop ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>
                    {autoDrop
                      ? isBn ? 'অটো বন্ধ করুন' : 'Stop Auto'
                      : isBn ? 'অটো ড্রপ' : 'Auto Drop'}
                  </span>
                </button>
              </div>
            </div>
          </div>

        {/* Live Drop History Strip */}
        {history.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-200">
                {isBn ? 'সাম্প্রতিক কয়েন ড্রপ ও তাৎক্ষণিক পেআউট:' : 'Recent Drops & Instant Credits:'}
              </span>
              <span className="font-mono text-slate-400">
                {isBn ? `শেষ ${history.length}টি` : `Last ${history.length}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {history.map((item) => {
                const isWin = item.multiplier >= 1;
                const isBig = item.multiplier >= 3;
                return (
                  <div
                    key={item.id}
                    className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 ${
                      isBig
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                        : isWin
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="font-bold">{item.multiplier}x</span>
                    <span className="text-[10px] opacity-75">({item.percent}%)</span>
                    {item.bet > 0 && (
                      <span className={`font-bold ${isWin ? 'text-emerald-300' : 'text-slate-400'}`}>
                        +৳{item.payout.toFixed(item.payout >= 10 ? 1 : 2)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </StallBoothShell>
  );
};
