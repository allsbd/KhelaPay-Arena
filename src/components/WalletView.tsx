import React, { useEffect, useState } from 'react';
import { GatewaySettings, Language, PaymentGateway, UserPrivateInfo, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import { submitDepositRequest, submitWithdrawalRequest } from '../services/firestoreService';
import { verifyTotpToken } from '../utils/totp';
import { soundFx } from '../utils/sound';
import { WalletReelMode, WalletTutorialReels } from './WalletTutorialReels';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Film,
  Lock,
  Play,
  ShieldCheck
} from 'lucide-react';

interface WalletViewProps {
  user: UserProfile;
  privateInfo: UserPrivateInfo;
  gatewaySettings: GatewaySettings;
  lang: Language;
  initialModeRequest?: { mode: 'deposit' | 'withdraw'; nonce: number } | null;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const QUICK_AMOUNTS = [100, 300, 500, 1000, 2500];

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  privateInfo,
  gatewaySettings,
  lang,
  initialModeRequest,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [mode, setMode] = useState<'deposit' | 'withdraw'>(initialModeRequest?.mode || 'deposit');

  useEffect(() => {
    if (initialModeRequest) {
      setMode(initialModeRequest.mode);
    }
  }, [initialModeRequest]);
  const [gateway, setGateway] = useState<PaymentGateway>('bkash');
  const [amount, setAmount] = useState<string>('500');
  const [accountNumber, setAccountNumber] = useState<string>(privateInfo.bkashNumber || '');
  const [trxId, setTrxId] = useState<string>('');
  const [totpCode, setTotpCode] = useState<string>('');
  const [copiedMerchant, setCopiedMerchant] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [activeReelMode, setActiveReelMode] = useState<WalletReelMode | null>(null);

  const selectGateway = (gw: PaymentGateway) => {
    setGateway(gw);
    if (gw === 'bkash' && privateInfo.bkashNumber) setAccountNumber(privateInfo.bkashNumber);
    else if (gw === 'nagad' && privateInfo.nagadNumber) setAccountNumber(privateInfo.nagadNumber);
    else if (gw === 'rocket' && privateInfo.rocketNumber) setAccountNumber(privateInfo.rocketNumber);
  };

  const merchantNumber =
    gateway === 'bkash'
      ? gatewaySettings.bkashMerchant
      : gateway === 'nagad'
      ? gatewaySettings.nagadMerchant
      : gateway === 'rocket'
      ? gatewaySettings.rocketMerchant
      : 'DBBL-AC-109220014881';

  const copyMerchant = () => {
    navigator.clipboard.writeText(merchantNumber).then(() => {
      setCopiedMerchant(true);
      window.setTimeout(() => setCopiedMerchant(false), 1800);
    });
  };

  const activeCommissionRate = Math.max(
    0,
    Math.min(50, Number(Number(gatewaySettings.platformCommissionRate ?? 0).toFixed(2)) || 0)
  );
  const parsedAmount = Number(amount);
  const validPreviewAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const previewFee = Number(((validPreviewAmount * activeCommissionRate) / 100).toFixed(2));
  const previewNet = Number(Math.max(0, validPreviewAmount - previewFee).toFixed(2));

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gatewaySettings.maintenanceMode) {
      onNotifyToast(
        lang === 'bn'
          ? 'পেমেন্ট গেটওয়ে সাময়িকভাবে মেইনটেন্যান্সে আছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।'
          : 'Payment gateway is temporarily under maintenance. Please try again later.',
        'error'
      );
      return;
    }
    if (user.status === 'blocked') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < gatewaySettings.minDeposit) {
      onNotifyToast(
        lang === 'bn'
          ? `সর্বনিম্ন ডিপোজিট ৳${gatewaySettings.minDeposit}`
          : `Minimum deposit is ৳${gatewaySettings.minDeposit}`,
        'error'
      );
      return;
    }
    if (!accountNumber.trim() || trxId.trim().length < 5) {
      onNotifyToast(
        lang === 'bn'
          ? 'প্রেরক নম্বর এবং সঠিক TrxID লিখুন।'
          : 'Enter sender number and valid Transaction ID (TrxID).',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitDepositRequest(
        user,
        gateway,
        amt,
        accountNumber.trim(),
        trxId.trim(),
        activeCommissionRate
      );
      setTrxId('');
      onNotifyToast(
        lang === 'bn'
          ? 'ডিপোজিট রিকোয়েস্ট জমা হয়েছে! অ্যাডমিন যাচাইয়ের পর ব্যালেন্স যুক্ত হবে।'
          : 'Deposit request submitted! Balance updates upon verification.',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Deposit failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gatewaySettings.maintenanceMode) {
      onNotifyToast(
        lang === 'bn'
          ? 'পেমেন্ট গেটওয়ে সাময়িকভাবে মেইনটেন্যান্সে আছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।'
          : 'Payment gateway is temporarily under maintenance. Please try again later.',
        'error'
      );
      return;
    }
    if (user.status === 'blocked') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < gatewaySettings.minWithdraw) {
      onNotifyToast(
        lang === 'bn'
          ? `সর্বনিম্ন উইথড্রয়াল ৳${gatewaySettings.minWithdraw}`
          : `Minimum withdrawal is ৳${gatewaySettings.minWithdraw}`,
        'error'
      );
      return;
    }
    if (amt > user.balance) {
      onNotifyToast(t.games.insufficientBalance, 'error');
      return;
    }
    if (accountNumber.trim().length < 11) {
      onNotifyToast(
        lang === 'bn' ? 'সঠিক পেমেন্ট নম্বর দিন।' : 'Enter a valid payout account number.',
        'error'
      );
      return;
    }

    if (privateInfo.twoFactorEnabled && privateInfo.twoFactorSecret) {
      const cleanCode = totpCode.trim().toUpperCase();
      const validTotp = verifyTotpToken(privateInfo.twoFactorSecret, cleanCode);
      const validBackup = privateInfo.backupCodes?.includes(cleanCode);
      if (!validTotp && !validBackup) {
        onNotifyToast(
          lang === 'bn'
            ? '২এফএ (2FA) কোডটি সঠিক নয়।'
            : 'Invalid 2FA authenticator or backup code.',
          'error'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await submitWithdrawalRequest(user, gateway, amt, accountNumber.trim(), activeCommissionRate);
      setTotpCode('');
      onNotifyToast(
        lang === 'bn'
          ? 'দ্রুত উইথড্রয়াল অনুরোধ সম্পন্ন হয়েছে! ফিন্যান্স যাচাই প্রক্রিয়াধীন।'
          : 'Fast withdrawal request submitted and queued for verification.',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Withdrawal failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const gateways: { id: PaymentGateway; label: string; brandColor: string; sub: string }[] = [
    { id: 'bkash', label: t.wallet.gatewayBkash, brandColor: 'text-[#E2136E]', sub: 'Instant TrxID' },
    { id: 'nagad', label: t.wallet.gatewayNagad, brandColor: 'text-[#F6921E]', sub: 'Fast Payout' },
    { id: 'rocket', label: t.wallet.gatewayRocket, brandColor: 'text-[#8C3494]', sub: 'DBBL Mobile' },
    { id: 'bank_card', label: t.wallet.gatewayCard, brandColor: 'text-slate-700 dark:text-slate-200', sub: 'NPSB / Card' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.wallet.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.wallet.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          <button
            onClick={() => setMode('deposit')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              mode === 'deposit'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
            {t.wallet.depositTab}
          </button>
          <button
            onClick={() => setMode('withdraw')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              mode === 'withdraw'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
            {t.wallet.withdrawTab}
          </button>
        </div>
      </div>

      {/* Balance Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.availableBalance}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            ৳{user.balance.toFixed(2)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.lockedBalance}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            ৳{user.lockedBalance.toFixed(2)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'নিরাপত্তা অবস্থা' : 'Payout Security'}
          </div>
          <div className="text-sm font-semibold mt-2 flex items-center gap-2">
            {privateInfo.twoFactorEnabled ? (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-400">
                  {lang === 'bn' ? '২এফএ (2FA) সক্রিয়' : '2FA Protected'}
                </span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-600" />
                <span className="text-amber-700 dark:text-amber-400">
                  {lang === 'bn' ? '২এফএ চালু করার পরামর্শ' : '2FA Recommended'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Gateway Maintenance Banner */}
      {gatewaySettings.maintenanceMode && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            {lang === 'bn'
              ? 'অ্যাডমিন সাময়িকভাবে ডিপোজিট ও উইথড্রয়াল গেটওয়ে মেইনটেন্যান্স মোডে রেখেছেন।'
              : 'Deposits and withdrawals are temporarily paused by the administrator for gateway maintenance.'}
          </span>
        </div>
      )}

      {/* Gateway + Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-display font-semibold text-base">{t.wallet.selectGateway}</h2>
            <div className="grid grid-cols-2 gap-3">
              {gateways.map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => selectGateway(gw.id)}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    gateway === gw.id
                      ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className={`font-display font-bold text-sm ${gw.brandColor}`}>{gw.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{gw.sub}</div>
                </button>
              ))}
            </div>

            {mode === 'deposit' && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.wallet.merchantInstruction}
                </p>
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <span className="font-mono font-bold text-sm tabular-nums">{merchantNumber}</span>
                  <button
                    type="button"
                    onClick={copyMerchant}
                    className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedMerchant ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedMerchant ? t.common.copied : t.common.copy}
                  </button>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {lang === 'bn'
                    ? `সীমা: ৳${gatewaySettings.minDeposit} – ৳50,000`
                    : `Limit: ৳${gatewaySettings.minDeposit} – ৳50,000`}
                </div>
              </div>
            )}

            {mode === 'withdraw' && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                <div>
                  {lang === 'bn'
                    ? `সর্বনিম্ন উইথড্রয়াল: ৳${gatewaySettings.minWithdraw}`
                    : `Minimum withdrawal: ৳${gatewaySettings.minWithdraw}`}
                </div>
                <div>
                  {lang === 'bn'
                    ? 'উইথড্রয়াল সাবমিট হলে প্রসেসিং লকে চলে যাবে এবং অ্যাডমিন অনুমোদনের সাথে সাথে পেমেন্ট সম্পন্ন হবে।'
                    : 'Funds move to pending lock upon submission and settle immediately on finance verification.'}
                </div>
              </div>
            )}

            {/* Expandable Tutorial & 9:16 Screen Reel Launcher */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setShowTutorial((prev) => !prev);
                }}
                aria-expanded={showTutorial}
                aria-controls="wallet-tutorial-panel"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {showTutorial
                      ? t.wallet.tutorialHide
                      : mode === 'deposit'
                      ? t.wallet.tutorialToggleDeposit
                      : t.wallet.tutorialToggleWithdraw}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    showTutorial ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showTutorial && (
                <div
                  id="wallet-tutorial-panel"
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setActiveReelMode(mode);
                    }}
                    className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer group"
                  >
                    <div className="w-11 aspect-[9/16] rounded-md overflow-hidden bg-slate-800 border border-slate-700 relative shrink-0 flex flex-col items-center justify-center">
                      {mode === 'deposit' ? (
                        <ArrowDownLeft className="w-4 h-4 text-emerald-400 mb-1" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-amber-400 mb-1" />
                      )}
                      <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center">
                        <Play className="w-4 h-4 text-white fill-white group-hover:scale-110 transition-transform" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">
                          {mode === 'deposit'
                            ? t.wallet.watchDepositReel
                            : t.wallet.watchWithdrawReel}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                        9:16 · 0:17 · {t.games.reelSubtitle}
                      </div>
                    </div>
                  </button>

                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.games.tutorialHeading}
                  </div>
                  <ol className="space-y-2">
                    {(mode === 'deposit'
                      ? t.wallet.depositTutorial.steps
                      : t.wallet.withdrawTutorial.steps
                    ).map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                      >
                        <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                      {t.games.tutorialTipLabel}:
                    </strong>{' '}
                    {mode === 'deposit'
                      ? t.wallet.depositTutorial.tip
                      : t.wallet.withdrawTutorial.tip}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={mode === 'deposit' ? handleDeposit : handleWithdraw}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
          >
            <h2 className="font-display font-semibold text-lg">
              {mode === 'deposit' ? t.wallet.depositTab : t.wallet.withdrawTab} · {gateway.toUpperCase()}
            </h2>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.wallet.amountLabel}
              </label>
              <input
                type="number"
                min={10}
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_AMOUNTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setAmount(String(q))}
                    className="px-3 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-medium tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    ৳{q}
                  </button>
                ))}
              </div>
              {activeCommissionRate > 0 && validPreviewAmount > 0 && (
                <div className="mt-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span>
                      {lang === 'bn'
                        ? `প্ল্যাটফর্ম কমিশন (${activeCommissionRate}%)`
                        : `Platform Commission (${activeCommissionRate}%)`}
                    </span>
                    <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      -৳{previewFee.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-slate-100">
                    <span>
                      {mode === 'deposit'
                        ? lang === 'bn'
                          ? 'ওয়ালেটে নিট জমা হবে'
                          : 'Net Credited to Wallet'
                        : lang === 'bn'
                        ? 'নিট পেআউট পাবেন'
                        : 'Net Payout'}
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ৳{previewNet.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === 'deposit' ? t.wallet.senderNumber : t.wallet.receiveNumber}
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {mode === 'deposit' ? (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t.wallet.trxIdLabel}
                </label>
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BL9K4M2X8P"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            ) : (
              privateInfo.twoFactorEnabled && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t.wallet.twoFactorPrompt}
                  </label>
                  <input
                    type="text"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit code or backup code"
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )
            )}

            <button
              type="submit"
              disabled={submitting || gatewaySettings.maintenanceMode}
              className="w-full py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? t.common.loading
                : gatewaySettings.maintenanceMode
                ? lang === 'bn'
                  ? 'গেটওয়ে মেইনটেন্যান্সে আছে'
                  : 'Gateway Under Maintenance'
                : mode === 'deposit'
                ? t.wallet.submitDeposit
                : t.wallet.submitWithdraw}
            </button>
          </form>
        </div>
      </div>

      {activeReelMode && (
        <WalletTutorialReels
          initialMode={activeReelMode}
          activeGateway={gateway}
          gatewaySettings={gatewaySettings}
          lang={lang}
          onClose={() => setActiveReelMode(null)}
          onSwitchWalletMode={(nextMode) => setMode(nextMode)}
        />
      )}
    </div>
  );
};
