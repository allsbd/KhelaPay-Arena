import React, { useEffect, useState } from 'react';
import {
  INVITEE_BONUS_BDT,
  Language,
  REFERRER_BONUS_BDT,
  ReferralRecord,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import { applyReferralCode } from '../services/firestoreService';
import { formatTimestamp } from '../utils/offlineCache';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { soundFx } from '../utils/sound';
import { Check, CheckCircle2, Copy, Gift, Link2, Share2, Ticket, UserPlus, Users, WifiOff } from 'lucide-react';

interface ReferralViewProps {
  user: UserProfile;
  referrals: ReferralRecord[];
  lang: Language;
  pendingRefCode: string;
  onClearPendingRefCode: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const ReferralView: React.FC<ReferralViewProps> = ({
  user,
  referrals,
  lang,
  pendingRefCode,
  onClearPendingRefCode,
  onNotifyToast
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const [codeInput, setCodeInput] = useState(pendingRefCode || '');
  const [submitting, setSubmitting] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (pendingRefCode && !codeInput) {
      setCodeInput(pendingRefCode);
    }
  }, [pendingRefCode, codeInput]);

  const myCode = user.referralCode || `KP${user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteLink = origin ? `${origin}/?ref=${myCode}` : `?ref=${myCode}`;

  const totalFriends = Math.max(user.referralCount || 0, referrals.length);
  const totalEarnedFromReferrals =
    referrals.length > 0
      ? referrals.reduce((sum, item) => sum + (item.referrerBonus || REFERRER_BONUS_BDT), 0)
      : totalFriends * REFERRER_BONUS_BDT;

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      onNotifyToast(
        type === 'code'
          ? lang === 'bn'
            ? `রেফারেল কোড (${myCode}) কপি হয়েছে!`
            : `Referral code (${myCode}) copied!`
          : lang === 'bn'
          ? 'ইনভাইট লিংক কপি হয়েছে!'
          : 'Invite link copied!',
        'success'
      );
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      onNotifyToast(lang === 'bn' ? 'কপি করা যায়নি।' : 'Copy failed.', 'error');
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.brand,
          text:
            lang === 'bn'
              ? `KhelaPay Arena-তে আমার রেফারেল কোড (${myCode}) ব্যবহার করে জয়েন করলেই পাচ্ছ ৳${INVITEE_BONUS_BDT} বোনাস!`
              : `Join KhelaPay Arena with my referral code ${myCode} and claim a ৳${INVITEE_BONUS_BDT} bonus!`,
          url: inviteLink
        });
        return;
      } catch {
        // User cancelled share dialog or unsupported
      }
    }
    handleCopy(inviteLink, 'link');
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      onNotifyToast(
        lang === 'bn' ? 'কোড যাচাই করতে ইন্টারনেট সংযোগ প্রয়োজন।' : 'Internet connection required to redeem code.',
        'error'
      );
      return;
    }
    if (user.status !== 'active') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    const clean = codeInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,16}$/.test(clean)) {
      onNotifyToast(
        lang === 'bn' ? 'সঠিক রেফারেল কোড দিন (৪-১৬ অক্ষর/সংখ্যা)।' : 'Enter a valid 4-16 character referral code.',
        'error'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await applyReferralCode(user, clean);
      soundFx.win();
      onClearPendingRefCode();
      setCodeInput('');
      onNotifyToast(
        lang === 'bn'
          ? `অভিনন্দন! @${res.referrerUsername}-এর কোড ব্যবহার করে ৳${res.inviteeBonus} বোনাস পেয়েছেন।`
          : `Success! Redeemed @${res.referrerUsername}’s code for a ৳${res.inviteeBonus} bonus.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to apply referral code';
      onNotifyToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t.referral.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.referral.subtitle}</p>
      </div>

      {!isOnline && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'অফলাইন মোড: আপনার রেফারেল কোড ও পূর্বের তালিকা দেখা যাচ্ছে, তবে নতুন কোড ব্যবহার করতে ইন্টারনেট প্রয়োজন।'
              : 'Offline Mode: Viewing cached referral details. Redeeming a referral code requires an internet connection.'}
          </span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.referral.friendsInvited}</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-1">{totalFriends}</div>
          </div>
          <Users className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.referral.referralEarned}</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
              ৳{totalEarnedFromReferrals.toFixed(2)}
            </div>
          </div>
          <Gift className="w-6 h-6 text-amber-500 shrink-0" />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t.referral.rewardSplit}</div>
            <div className="text-lg font-display font-bold mt-1">{t.referral.rewardSplitDesc}</div>
          </div>
          <UserPlus className="w-6 h-6 text-slate-600 dark:text-slate-300 shrink-0" />
        </div>
      </div>

      {/* Share Code & Redeem Code Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Your Referral Code & Invite Link */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.referral.yourCodeLabel}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[180px] px-4 py-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xl font-bold tracking-widest text-emerald-600 dark:text-emerald-400">
                {myCode}
              </div>
              <button
                type="button"
                onClick={() => handleCopy(myCode, 'code')}
                className="px-4 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
              >
                {copiedType === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedType === 'code' ? t.common.copied : t.referral.copyCode}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.referral.inviteLinkLabel}
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-600 dark:text-slate-300 truncate flex items-center gap-2">
                <Link2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{inviteLink}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(inviteLink, 'link')}
                className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{t.referral.copyLink}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="px-3.5 py-2.5 rounded-lg border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t.referral.shareBtn}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Apply Friend's Referral Code */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Ticket className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display font-semibold text-base">{t.referral.redeemTitle}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.referral.redeemSubtitle}
              </p>
            </div>
          </div>

          {user.referredBy ? (
            <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.referral.redeemedTitle}</span>
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{t.referral.redeemedDesc}</p>
              {user.referredByCode && (
                <div className="pt-1 font-mono text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Code: {user.referredByCode}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleRedeem} className="space-y-3 pt-1">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder={t.referral.redeemPlaceholder}
                maxLength={16}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                disabled={submitting || !isOnline || user.status !== 'active'}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? t.referral.redeeming : t.referral.redeemBtn}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Invited Friends History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display font-semibold text-base">{t.referral.historyTitle}</h2>
          <span className="font-mono text-xs text-slate-500">{referrals.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-6">{t.referral.colFriend}</th>
                <th className="py-3 px-4">{t.referral.colBonus}</th>
                <th className="py-3 px-4">{t.referral.colDate}</th>
                <th className="py-3 px-6">{t.referral.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {referrals.map((ref) => (
                <tr key={ref.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-6 font-mono font-medium">@{ref.inviteeUsername}</td>
                  <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +৳{ref.referrerBonus.toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {formatTimestamp(ref.createdAt)}
                  </td>
                  <td className="py-3.5 px-6 text-xs font-semibold capitalize text-emerald-600 dark:text-emerald-400">
                    {ref.status}
                  </td>
                </tr>
              ))}
              {referrals.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 px-6 text-center text-xs text-slate-500">
                    {t.referral.noHistory}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
