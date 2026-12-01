import React, { useState } from 'react';
import { Language, TransactionRecord, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import { downloadCsv } from '../utils/exportCsv';
import { formatTimestamp } from '../utils/offlineCache';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Download, Search, WifiOff, X } from 'lucide-react';

interface TransactionsViewProps {
  user: UserProfile;
  transactions: TransactionRecord[];
  lang: Language;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({ user, transactions, lang }) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const [typeFilter, setTypeFilter] = useState<'all' | 'deposit' | 'withdrawal' | 'game' | 'tournament'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);

  const filtered = transactions.filter((tx) => {
    const matchesType =
      typeFilter === 'all'
        ? true
        : typeFilter === 'game'
        ? tx.type === 'game_win' || tx.type === 'game_entry'
        : typeFilter === 'tournament'
        ? tx.type === 'tournament_entry' || tx.type === 'tournament_prize'
        : tx.type === typeFilter;

    const q = searchQuery.trim().toLowerCase();
    const formattedType = (tx.type ?? '').replace(/_/g, ' ').toLowerCase();
    const matchesSearch =
      !q ||
      (tx.txId ?? '').toLowerCase().includes(q) ||
      (tx.referenceId ?? '').toLowerCase().includes(q) ||
      (tx.type ?? '').toLowerCase().includes(q) ||
      formattedType.includes(q) ||
      (tx.gateway ?? '').toLowerCase().includes(q) ||
      (tx.note ?? '').toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const formatTime = (ts: unknown) => formatTimestamp(ts);

  const handleExport = () => {
    downloadCsv(
      `khelapay_ledger_${user.username}.csv`,
      ['TxID', 'Time', 'Type', 'Gateway', 'Reference', 'Amount', 'Commission Rate (%)', 'Commission Fee', 'Net Amount', 'Before', 'After', 'Status', 'Note'],
      filtered.map((tx) => [
        tx.txId,
        formatTime(tx.createdAt),
        tx.type,
        tx.gateway,
        tx.referenceId,
        tx.amount,
        tx.commissionRate ?? 0,
        tx.commissionAmount ?? 0,
        tx.netAmount ?? tx.amount,
        tx.balanceBefore,
        tx.balanceAfter,
        tx.status,
        tx.note
      ])
    );
  };

  const totalEarnings = user.totalGameWins + user.totalTournamentPrizes + user.totalReferralBonus;
  const sources = [
    { label: t.dashboard.earningsGame, value: user.totalGameWins, color: 'bg-emerald-600' },
    { label: t.dashboard.earningsTournament, value: user.totalTournamentPrizes, color: 'bg-amber-500' },
    { label: t.dashboard.earningsBonus, value: user.totalReferralBonus, color: 'bg-slate-600' }
  ];

  const statusColor = (status: TransactionRecord['status']) => {
    if (status === 'approved' || status === 'completed') return 'text-emerald-600 dark:text-emerald-400';
    if (status === 'pending') return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.transactions.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.transactions.subtitle}</p>
        </div>

        <button
          onClick={handleExport}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {t.common.exportCsv}
        </button>
      </div>

      {!isOnline && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'আপনি অফলাইনে সংরক্ষিত পূর্ববর্তী লেনদেনের তালিকা দেখছেন। ইন্টারনেটে যুক্ত হলে নতুন লেনদেন স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।'
              : 'Showing locally cached past transaction history. New transactions will sync automatically once back online.'}
          </span>
        </div>
      )}

      {/* Earnings Source Breakdown */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display font-semibold text-base">{t.dashboard.earningsTitle}</h2>
          <span className="font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {lang === 'bn' ? 'মোট আয়:' : 'Total Earned:'} ৳{totalEarnings.toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {sources.map((src) => {
            const pct = totalEarnings > 0 ? Math.round((src.value / totalEarnings) * 100) : 0;
            return (
              <div key={src.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">{src.label}</span>
                  <span className="font-mono font-semibold tabular-nums">{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full ${src.color}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="font-mono text-sm font-bold tabular-nums">৳{src.value.toFixed(2)}</div>
              </div>
            );
          })}
          <div className="space-y-1.5 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-3 md:pt-0 md:pl-4">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t.dashboard.earningsDeposit}</div>
            <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              ৳{user.totalDeposited.toFixed(2)}
            </div>
            <div className="text-xs font-mono text-slate-500 tabular-nums">
              {lang === 'bn' ? 'মোট উত্তোলন:' : 'Withdrawn:'} ৳{user.totalWithdrawn.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {(['all', 'deposit', 'withdrawal', 'game', 'tournament'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setTypeFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab === 'all'
                ? t.common.all
                : tab === 'deposit'
                ? t.wallet.depositTab
                : tab === 'withdrawal'
                ? t.wallet.withdrawTab
                : tab === 'game'
                ? lang === 'bn'
                  ? 'গেমস'
                  : 'Games'
                : t.tournaments.title}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.transactions.searchPlaceholder}
            aria-label={t.transactions.searchPlaceholder}
            className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.common.close}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Transparent Ledger Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                <th className="py-3 px-4">{t.transactions.colTime}</th>
                <th className="py-3 px-4">{t.transactions.colType}</th>
                <th className="py-3 px-4">{t.transactions.colGateway}</th>
                <th className="py-3 px-4 text-right">{t.transactions.colAmount}</th>
                <th className="py-3 px-4 text-right">{t.transactions.colBalance}</th>
                <th className="py-3 px-4 text-right">{t.transactions.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'কোনো লেনদেন পাওয়া যায়নি।' : 'No transactions found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const isCredit =
                    tx.type === 'deposit' || tx.type === 'game_win' || tx.type === 'tournament_prize' || tx.type === 'bonus' || tx.type === 'refund';
                  return (
                    <tr
                      key={tx.txId}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                        {formatTime(tx.createdAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium capitalize">{tx.type.replace(/_/g, ' ')}</div>
                        <div className="text-[11px] font-mono text-slate-400">{tx.txId}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold uppercase">{tx.gateway}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="font-mono text-slate-500">{tx.referenceId}</span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div>
                          {isCredit ? '+' : '-'}৳{tx.amount.toFixed(2)}
                        </div>
                        {typeof tx.commissionAmount === 'number' && tx.commissionAmount > 0 && (
                          <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'নিট' : 'Net'} ৳
                            {(tx.netAmount ?? Math.max(0, tx.amount - tx.commissionAmount)).toFixed(2)} (
                            {tx.commissionRate ?? 0}%)
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        ৳{tx.balanceBefore.toFixed(0)} → ৳{tx.balanceAfter.toFixed(0)}
                      </td>
                      <td className={`py-3 px-4 text-right text-xs font-semibold capitalize whitespace-nowrap ${statusColor(tx.status)}`}>
                        {tx.status}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">{t.transactions.receiptTitle}</h3>
              <button
                onClick={() => setSelectedTx(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono font-medium">{selectedTx.txId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference / TrxID</span>
                <span className="font-mono font-medium">{selectedTx.referenceId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Gateway</span>
                <span className="uppercase font-semibold">{selectedTx.gateway}</span>
              </div>
              {selectedTx.accountNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Account</span>
                  <span className="font-mono">{selectedTx.accountNumber}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-mono font-bold tabular-nums">৳{selectedTx.amount.toFixed(2)}</span>
              </div>
              {typeof selectedTx.commissionAmount === 'number' && selectedTx.commissionAmount > 0 && (
                <>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">
                      {lang === 'bn'
                        ? `প্ল্যাটফর্ম কমিশন (${selectedTx.commissionRate ?? 0}%)`
                        : `Platform Commission (${selectedTx.commissionRate ?? 0}%)`}
                    </span>
                    <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      -৳{selectedTx.commissionAmount.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      {lang === 'bn' ? 'নিট পরিমাণ' : 'Net Amount'}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ৳{(selectedTx.netAmount ?? Math.max(0, selectedTx.amount - selectedTx.commissionAmount)).toFixed(2)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Balance Snapshot</span>
                <span className="font-mono tabular-nums">
                  ৳{selectedTx.balanceBefore.toFixed(2)} → ৳{selectedTx.balanceAfter.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className={`font-semibold capitalize ${statusColor(selectedTx.status)}`}>
                  {selectedTx.status}
                </span>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                {selectedTx.note}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
