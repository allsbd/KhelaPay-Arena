import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Language, TransactionRecord, UserProfile } from '../types';
import { extractTimestampMillis } from '../utils/offlineCache';
import {
  formatCompactBdt,
  formatCurrencyBdt,
  formatLocalizedDate,
  getLocale
} from '../utils/formatters';

interface AdminTrendsChartProps {
  users: UserProfile[];
  transactions: TransactionRecord[];
  lang: Language;
  loading?: boolean;
}

type VolumeScope = 'all' | 'cashflow' | 'gaming';

interface DailyTrendPoint {
  dateKey: string;
  dateMs: number;
  isToday: boolean;
  isYesterday: boolean;
  shortLabel: string;
  fullLabel: string;
  registrations: number;
  transactionVolume: number;
  transactionCount: number;
  depositVolume: number;
  withdrawalVolume: number;
  gamingVolume: number;
  bonusVolume: number;
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: DailyTrendPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: Language;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, lang }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const locale = getLocale(lang);
  const localizedDate = formatLocalizedDate(point.dateMs, lang, 'full');
  const relativeTag = point.isToday
    ? lang === 'bn'
      ? 'আজ'
      : 'Today'
    : point.isYesterday
    ? lang === 'bn'
      ? 'গতকাল'
      : 'Yesterday'
    : null;

  const avgTx =
    point.transactionCount > 0 ? point.transactionVolume / point.transactionCount : 0;

  const breakdownRows: { label: string; amount: number; dotClass: string }[] = [
    {
      label: lang === 'bn' ? 'ডিপোজিট' : 'Deposits',
      amount: point.depositVolume,
      dotClass: 'bg-emerald-500'
    },
    {
      label: lang === 'bn' ? 'উইথড্রয়াল' : 'Withdrawals',
      amount: point.withdrawalVolume,
      dotClass: 'bg-amber-500'
    },
    {
      label: lang === 'bn' ? 'গেম ও টুর্নামেন্ট' : 'Games & Cups',
      amount: point.gamingVolume,
      dotClass: 'bg-indigo-500'
    },
    {
      label: lang === 'bn' ? 'বোনাস ও রিফান্ড' : 'Bonuses & Refunds',
      amount: point.bonusVolume,
      dotClass: 'bg-teal-500'
    }
  ].filter((row) => row.amount > 0);

  return (
    <div className="min-w-[230px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-3.5 py-3 shadow-xl text-xs">
      <div className="flex items-center justify-between gap-3 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {localizedDate}
        </span>
        {relativeTag && (
          <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 shrink-0">
            {relativeTag}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-sky-500 inline-block shrink-0" />
            {lang === 'bn' ? 'নতুন নিবন্ধন' : 'Registrations'}
          </span>
          <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
            {point.registrations.toLocaleString(locale)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
            {lang === 'bn' ? 'লেনদেন ভলিউম' : 'Tx Volume'}
          </span>
          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrencyBdt(point.transactionVolume, lang, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            })}
          </span>
        </div>

        <div className="flex items-center justify-between gap-6 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
          <span>{lang === 'bn' ? 'মোট লেনদেন সংখ্যা' : 'Transactions'}</span>
          <span className="font-mono tabular-nums">
            {point.transactionCount.toLocaleString(locale)}
          </span>
        </div>

        {point.transactionCount > 0 && (
          <div className="flex items-center justify-between gap-6 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{lang === 'bn' ? 'গড় লেনদেন' : 'Avg. Transaction'}</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatCurrencyBdt(avgTx, lang, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
              })}
            </span>
          </div>
        )}

        {breakdownRows.length > 0 && (
          <div className="pt-2 mt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {lang === 'bn' ? 'লেনদেনের বিবরণ' : 'Volume Breakdown'}
            </div>
            {breakdownRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-5 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className={`w-1.5 h-1.5 rounded-full ${row.dotClass} inline-block shrink-0`} />
                  {row.label}
                </span>
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatCurrencyBdt(row.amount, lang, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminTrendsChart: React.FC<AdminTrendsChartProps> = ({
  users,
  transactions,
  lang,
  loading = false
}) => {
  const [scope, setScope] = useState<VolumeScope>('all');
  const locale = getLocale(lang);

  const { series, totalRegistrations30d, totalVolume30d, activeDaysCount } = useMemo(() => {
    const today = new Date();
    const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayKey = toLocalDateKey(dayStart);
    const yesterdayDate = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterdayDate);

    const buckets = new Map<string, DailyTrendPoint>();
    const orderedKeys: string[] = [];

    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() - offset);
      const key = toLocalDateKey(d);
      orderedKeys.push(key);
      buckets.set(key, {
        dateKey: key,
        dateMs: d.getTime(),
        isToday: key === todayKey,
        isYesterday: key === yesterdayKey,
        shortLabel: formatLocalizedDate(d, lang, 'short'),
        fullLabel: formatLocalizedDate(d, lang, 'full'),
        registrations: 0,
        transactionVolume: 0,
        transactionCount: 0,
        depositVolume: 0,
        withdrawalVolume: 0,
        gamingVolume: 0,
        bonusVolume: 0
      });
    }

    let regSum = 0;
    users.forEach((u) => {
      const ms = extractTimestampMillis(u.createdAt);
      if (ms <= 0) return;
      const key = toLocalDateKey(new Date(ms));
      const point = buckets.get(key);
      if (point) {
        point.registrations += 1;
        regSum += 1;
      }
    });

    let volSum = 0;
    transactions.forEach((tx) => {
      if (tx.status === 'rejected') return;
      if (scope === 'cashflow' && tx.type !== 'deposit' && tx.type !== 'withdrawal') return;
      if (
        scope === 'gaming' &&
        tx.type !== 'game_entry' &&
        tx.type !== 'game_win' &&
        tx.type !== 'tournament_entry' &&
        tx.type !== 'tournament_prize'
      ) {
        return;
      }

      const ms = extractTimestampMillis(tx.createdAt);
      if (ms <= 0) return;
      const key = toLocalDateKey(new Date(ms));
      const point = buckets.get(key);
      if (point) {
        const amt = Number(tx.amount) || 0;
        point.transactionVolume = Math.round((point.transactionVolume + amt) * 100) / 100;
        point.transactionCount += 1;
        if (tx.type === 'deposit') {
          point.depositVolume = Math.round((point.depositVolume + amt) * 100) / 100;
        } else if (tx.type === 'withdrawal') {
          point.withdrawalVolume = Math.round((point.withdrawalVolume + amt) * 100) / 100;
        } else if (
          tx.type === 'game_entry' ||
          tx.type === 'game_win' ||
          tx.type === 'tournament_entry' ||
          tx.type === 'tournament_prize'
        ) {
          point.gamingVolume = Math.round((point.gamingVolume + amt) * 100) / 100;
        } else {
          point.bonusVolume = Math.round((point.bonusVolume + amt) * 100) / 100;
        }
        volSum += amt;
      }
    });

    const rows = orderedKeys.map((k) => buckets.get(k)!);
    const activeDays = rows.filter((r) => r.registrations > 0 || r.transactionVolume > 0).length;

    return {
      series: rows,
      totalRegistrations30d: regSum,
      totalVolume30d: Math.round(volSum * 100) / 100,
      activeDaysCount: activeDays
    };
  }, [users, transactions, lang, scope]);

  const scopeOptions: { id: VolumeScope; label: string }[] = [
    { id: 'all', label: lang === 'bn' ? 'সব ভলিউম' : 'All Volume' },
    { id: 'cashflow', label: lang === 'bn' ? 'ডিপোজিট ও উইথড্র' : 'Deposits & Withdrawals' },
    { id: 'gaming', label: lang === 'bn' ? 'গেম ও টুর্নামেন্ট' : 'Games & Cups' }
  ];

  return (
    <section
      aria-label={lang === 'bn' ? '৩০ দিনের নিবন্ধন ও লেনদেন প্রবণতা' : '30-Day Registration & Transaction Volume Trends'}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            {lang === 'bn'
              ? 'দৈনিক ইউজার নিবন্ধন ও লেনদেন ভলিউম (গত ৩০ দিন)'
              : 'Daily User Registrations & Transaction Volume (Last 30 Days)'}
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {lang === 'bn' ? '৩০ দিনে নতুন ইউজার:' : '30d Registrations:'}{' '}
              <strong className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                {totalRegistrations30d.toLocaleString(locale)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {lang === 'bn' ? '৩০ দিনে মোট ভলিউম:' : '30d Volume:'}{' '}
              <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrencyBdt(totalVolume30d, lang, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeDaysCount.toLocaleString(locale)}/{(30).toLocaleString(locale)}{' '}
              {lang === 'bn' ? 'সক্রিয় দিন' : 'active days'}
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label={lang === 'bn' ? 'লেনদেন ফিল্টার' : 'Transaction volume filter'}
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90"
        >
          {scopeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScope(opt.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === opt.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-80 w-full rounded-lg bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
      ) : (
        <div className="w-full h-80 min-w-0">
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.4 }}
                minTickGap={24}
              />
              <YAxis
                yAxisId="registrations"
                orientation="left"
                allowDecimals={false}
                width={38}
                tickFormatter={(val: number) => Math.round(val).toLocaleString(locale)}
                tick={{ fontSize: 11, fill: '#0284c7' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="volume"
                orientation="right"
                width={66}
                tickFormatter={(val: number) => formatCompactBdt(val, lang)}
                tick={{ fontSize: 11, fill: '#059669' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<ChartTooltip lang={lang} />}
                cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={32}
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '12px' }}
              />
              <Line
                yAxisId="registrations"
                type="monotone"
                dataKey="registrations"
                name={lang === 'bn' ? 'দৈনিক নিবন্ধন (ইউজার)' : 'Daily Registrations'}
                stroke="#0ea5e9"
                strokeWidth={2.25}
                dot={{ r: 2.5, fill: '#0ea5e9', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#0ea5e9', stroke: '#ffffff', strokeWidth: 2 }}
              />
              <Line
                yAxisId="volume"
                type="monotone"
                dataKey="transactionVolume"
                name={lang === 'bn' ? 'দৈনিক লেনদেন ভলিউম (৳)' : 'Daily Transaction Volume (৳)'}
                stroke="#10b981"
                strokeWidth={2.25}
                dot={{ r: 2.5, fill: '#10b981', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && totalRegistrations30d === 0 && totalVolume30d === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {lang === 'bn'
              ? 'নির্বাচিত ফিল্টারে গত ৩০ দিনে কোনো নিবন্ধন বা লেনদেন পাওয়া যায়নি।'
              : 'No user registrations or transactions matched in the last 30 days for this filter.'}
          </span>
          {scope !== 'all' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {lang === 'bn' ? 'সব ভলিউম দেখুন' : 'Show All Volume'}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
