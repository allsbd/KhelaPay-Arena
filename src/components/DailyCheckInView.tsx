import React, { useEffect, useState } from 'react';
import {
  CHECKIN_COOLDOWN_MS,
  DAILY_CHECKIN_REWARDS,
  Language,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import { claimDailyCheckIn } from '../services/firestoreService';
import { extractTimestampMillis } from '../utils/offlineCache';
import { soundFx } from '../utils/sound';
import { CalendarCheck2, Check, Clock, Flame, Gift } from 'lucide-react';

interface DailyCheckInViewProps {
  user: UserProfile;
  lang: Language;
  isOnline: boolean;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export const DailyCheckInView: React.FC<DailyCheckInViewProps> = ({
  user,
  lang,
  isOnline,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [claimingCheckIn, setClaimingCheckIn] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lastCheckInMs = extractTimestampMillis(user.lastCheckInAt);
  const remainingMs = lastCheckInMs > 0 ? Math.max(0, lastCheckInMs + CHECKIN_COOLDOWN_MS - nowMs) : 0;
  const canClaimCheckIn = remainingMs === 0;

  useEffect(() => {
    setNowMs(Date.now());
    if (lastCheckInMs <= 0) return;
    const targetMs = lastCheckInMs + CHECKIN_COOLDOWN_MS;
    if (Date.now() >= targetMs) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= targetMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lastCheckInMs]);

  const currentStreak = user.checkInStreak || 0;
  const withinStreakWindow = lastCheckInMs > 0 && nowMs - lastCheckInMs <= 48 * 60 * 60 * 1000;
  const nextClaimStreak = canClaimCheckIn ? (withinStreakWindow ? currentStreak + 1 : 1) : Math.max(1, currentStreak);
  const activeDayIndex = (nextClaimStreak - 1) % DAILY_CHECKIN_REWARDS.length;
  const todaysReward = DAILY_CHECKIN_REWARDS[activeDayIndex];

  const handleClaimCheckIn = async () => {
    if (!isOnline) {
      onNotifyToast(t.dashboard.dailyCheckIn.offlineNote, 'error');
      return;
    }
    if (user.status !== 'active') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    if (!canClaimCheckIn || claimingCheckIn) return;

    setClaimingCheckIn(true);
    try {
      const result = await claimDailyCheckIn(user);
      soundFx.ding();
      onNotifyToast(
        lang === 'bn'
          ? `দৈনিক চেক-ইন বোনাস ৳${result.amount} ওয়ালেটে যোগ হয়েছে! (স্ট্রিক: ${result.streak} দিন)`
          : `Claimed ৳${result.amount} daily check-in bonus! (${result.streak}-day streak)`,
        'success'
      );
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      let userFriendlyMsg = rawMsg;
      if (rawMsg.includes('already claimed')) {
        userFriendlyMsg = lang === 'bn' ? 'গত ২৪ ঘণ্টার মধ্যে দৈনিক বোনাস ইতোমধ্যে সংগ্রহ করা হয়েছে।' : 'Daily bonus already claimed within the last 24 hours.';
      } else if (rawMsg.includes('blocked') || rawMsg.includes('Account is blocked')) {
        userFriendlyMsg = lang === 'bn' ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে বন্ধ রয়েছে।' : 'Account is blocked.';
      } else if (rawMsg.includes('permission') || rawMsg.includes('permission-denied')) {
        userFriendlyMsg = lang === 'bn' ? 'সার্ভার সংযোগ সমস্যা। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Permission or network issue. Please retry.';
      } else if (lang === 'bn') {
        userFriendlyMsg = 'বোনাস সংগ্রহ ব্যর্থ হয়েছে, অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।';
      }
      onNotifyToast(userFriendlyMsg, 'error');
    } finally {
      setClaimingCheckIn(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2.5">
          <Gift className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>{t.nav.dailyAccount}</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.dashboard.dailyCheckIn.subtitle}</p>
      </div>

      {/* 24-Hour Daily Check-In Reward Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display font-semibold text-base">{t.dashboard.dailyCheckIn.title}</h2>
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                  <Flame className="w-3.5 h-3.5" />
                  {t.dashboard.dailyCheckIn.streakLabel}: {currentStreak} {t.dashboard.dailyCheckIn.daysUnit}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.dailyCheckIn.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!canClaimCheckIn && (
              <div className="text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{t.dashboard.dailyCheckIn.nextIn}</span>
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatCountdown(remainingMs)}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleClaimCheckIn}
              disabled={!canClaimCheckIn || claimingCheckIn || !isOnline || user.status !== 'active'}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                canClaimCheckIn && isOnline && user.status === 'active'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
              }`}
            >
              {claimingCheckIn ? (
                <span>{t.dashboard.dailyCheckIn.claiming}</span>
              ) : canClaimCheckIn ? (
                <>
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>
                    {t.dashboard.dailyCheckIn.claimBtn} (+৳{todaysReward})
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t.dashboard.dailyCheckIn.claimedLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
          {DAILY_CHECKIN_REWARDS.map((reward, idx) => {
            const isClaimedInCycle = canClaimCheckIn ? idx < activeDayIndex : idx <= activeDayIndex;
            const isCurrentTarget = canClaimCheckIn && idx === activeDayIndex;
            return (
              <div
                key={idx}
                className={`p-2.5 rounded-lg border text-center transition-colors ${
                  isCurrentTarget
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                    : isClaimedInCycle
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.dashboard.dailyCheckIn.dayLabel} {idx + 1}
                </div>
                <div
                  className={`mt-1 font-mono text-sm font-bold tabular-nums flex items-center justify-center gap-1 ${
                    isCurrentTarget || isClaimedInCycle
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isClaimedInCycle && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>৳{reward}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
