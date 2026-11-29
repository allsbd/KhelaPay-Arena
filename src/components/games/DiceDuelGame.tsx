import React, { useState } from 'react';
import { Language } from '../../types';
import { soundFx } from '../../utils/sound';
import { Dices, RotateCcw } from 'lucide-react';

interface DiceDuelGameProps {
  stake: number;
  lang: Language;
  payoutScale?: number;
  onFinishRound: (result: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss';
  }) => Promise<void>;
}

type DiceZone = 'low' | 'seven' | 'high' | 'even' | 'odd';

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72]
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72]
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72]
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72]
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75]
  ]
};

const DiceFace: React.FC<{ value: number; rolling: boolean }> = ({ value, rolling }) => (
  <div
    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-slate-100 border-2 border-emerald-500/40 shadow-md flex items-center justify-center transition-transform duration-150 ${
      rolling ? 'scale-95 opacity-80' : 'scale-100'
    }`}
  >
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {(PIP_POSITIONS[value] || PIP_POSITIONS[1]).map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9" fill="#064e3b" />
      ))}
    </svg>
  </div>
);

export const DiceDuelGame: React.FC<DiceDuelGameProps> = ({
  stake,
  lang,
  payoutScale = 1,
  onFinishRound
}) => {
  const [zone, setZone] = useState<DiceZone>('high');
  const [dice, setDice] = useState<[number, number]>([4, 5]);
  const [rolling, setRolling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{
    sum: number;
    won: boolean;
    payout: number;
  } | null>(null);

  const scale = (base: number) => Number((base * payoutScale).toFixed(2));

  const zones: {
    id: DiceZone;
    label: string;
    labelBn: string;
    sub: string;
    mult: number;
    check: (sum: number) => boolean;
  }[] = [
    {
      id: 'low',
      label: 'Low (2 – 6)',
      labelBn: 'নিম্ন (২ – ৬)',
      sub: '41.6%',
      mult: scale(1.95),
      check: (s) => s >= 2 && s <= 6
    },
    {
      id: 'seven',
      label: 'Lucky 7',
      labelBn: 'লাকি ৭',
      sub: '16.7%',
      mult: scale(3.5),
      check: (s) => s === 7
    },
    {
      id: 'high',
      label: 'High (8 – 12)',
      labelBn: 'উচ্চ (৮ – ১২)',
      sub: '41.6%',
      mult: scale(1.95),
      check: (s) => s >= 8 && s <= 12
    },
    {
      id: 'even',
      label: 'Even Sum',
      labelBn: 'জোড় সংখ্যা',
      sub: '50%',
      mult: scale(1.85),
      check: (s) => s % 2 === 0
    },
    {
      id: 'odd',
      label: 'Odd Sum',
      labelBn: 'বিজোড় সংখ্যা',
      sub: '50%',
      mult: scale(1.85),
      check: (s) => s % 2 === 1
    }
  ];

  const activeZone = zones.find((z) => z.id === zone) || zones[0];

  const handleRoll = () => {
    if (rolling || busy) return;
    soundFx.click();
    setRolling(true);
    setLastResult(null);

    let ticks = 0;
    const interval = window.setInterval(() => {
      ticks++;
      setDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1
      ]);
      if (ticks >= 6) {
        window.clearInterval(interval);
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        const sum = d1 + d2;
        setDice([d1, d2]);
        setRolling(false);

        const won = activeZone.check(sum);
        const payout = won ? Number((stake * activeZone.mult).toFixed(2)) : 0;
        const score = won ? Math.round(sum * 40 + activeZone.mult * 100) : sum * 10;

        setLastResult({ sum, won, payout });
        if (won) soundFx.win();
        else soundFx.lose();

        setBusy(true);
        onFinishRound({
          payout,
          score,
          outcome: won ? 'win' : 'loss'
        }).finally(() => setBusy(false));
      }
    }, 65);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 overflow-hidden">
      <div className="px-5 py-3.5 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-semibold">
            {lang === 'bn' ? 'ট্যাকটিক্যাল ডাইস ডুয়েল' : 'Tactical Dice Duel'}
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-emerald-400 tabular-nums">
            {activeZone.mult.toFixed(2)}x
          </span>
        </div>
        <div className="text-xs font-mono text-slate-400 tabular-nums">
          {lang === 'bn' ? `স্টেক: ৳${stake}` : `Stake: ৳${stake}`}
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 p-6 rounded-xl bg-slate-950 border border-slate-800">
          <div className="flex items-center gap-5">
            <DiceFace value={dice[0]} rolling={rolling} />
            <DiceFace value={dice[1]} rolling={rolling} />
          </div>
          <div className="text-center sm:text-right space-y-1">
            <div className="text-xs text-slate-400">
              {lang === 'bn' ? 'দুই ছক্কার যোগফল' : 'Total Dice Sum'}
            </div>
            <div className="text-4xl font-mono font-bold tabular-nums text-white">
              {dice[0] + dice[1]}
            </div>
            {lastResult && (
              <div
                className={`text-sm font-mono font-semibold tabular-nums ${
                  lastResult.won ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {lastResult.won
                  ? lang === 'bn'
                    ? `জয়! +৳${lastResult.payout.toFixed(2)}`
                    : `Win! +৳${lastResult.payout.toFixed(2)}`
                  : lang === 'bn'
                  ? `মিলেনি (-৳${stake})`
                  : `Missed (-৳${stake})`}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-400">
            {lang === 'bn' ? 'টার্গেট জোন নির্বাচন করুন:' : 'Select Prediction Zone:'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                disabled={rolling || busy}
                onClick={() => setZone(z.id)}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                  zone === z.id
                    ? 'bg-emerald-600/20 border-emerald-500 text-white'
                    : 'bg-slate-950/50 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-semibold">{lang === 'bn' ? z.labelBn : z.label}</div>
                <div className="font-mono text-xs text-emerald-400 mt-1 tabular-nums">
                  {z.mult.toFixed(2)}x · {z.sub}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {lang === 'bn' ? 'সম্ভাব্য পেআউট:' : 'Potential Payout:'}{' '}
            <strong className="text-emerald-400">৳{(stake * activeZone.mult).toFixed(2)}</strong>
          </div>
          <button
            type="button"
            onClick={handleRoll}
            disabled={rolling || busy}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {lastResult ? <RotateCcw className="w-4 h-4" /> : <Dices className="w-4 h-4" />}
            {rolling
              ? lang === 'bn'
                ? 'রোল হচ্ছে...'
                : 'Rolling...'
              : lang === 'bn'
              ? 'ডাইস রোল করুন'
              : 'Roll Twin Dice'}
          </button>
        </div>
      </div>
    </div>
  );
};
