import React, { useEffect, useState } from 'react';
import { CHECKIN_COOLDOWN_MS, DAILY_CHECKIN_REWARDS, Language, UserProfile } from '../types';
import { claimDailyCheckIn } from '../services/firestoreService';
import { extractTimestampMillis } from '../utils/offlineCache';
import { soundFx } from '../utils/sound';
import { CalendarCheck2, Check, Clock, Flame, Gift, Sparkles, X } from 'lucide-react';

interface DailyRewardModalProps {
  user: UserProfile;
  lang: Language;
  onClose: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  user,
  lang,
  onClose,
  onNotifyToast
}) => {
  const [claiming, setClaiming] = useState(false);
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
  const nextClaimStreak = canClaimCheckIn
    ? (withinStreakWindow ? currentStreak + 1 : 1)
    : Math.max(1, currentStreak);
  const dayIndex = (nextClaimStreak - 1) % DAILY_CHECKIN_REWARDS.length;
  const rewardAmount = DAILY_CHECKIN_REWARDS[dayIndex];

  const handleClaim = async () => {
    if (claiming) return;
    if (!canClaimCheckIn) {
      onNotifyToast(
        lang === 'bn'
          ? `আজকের বোনাস ইতোমধ্যেই সংগৃহীত। পরবর্তী বোনাস ${formatCountdown(remainingMs)} পর পাবেন।`
          : `Bonus already claimed today. Next reward available in ${formatCountdown(remainingMs)}.`,
        'info'
      );
      return;
    }

    setClaiming(true);
    try {
      const res = await claimDailyCheckIn(user);
      soundFx.cash();
      onNotifyToast(
        lang === 'bn'
          ? `অভিনন্দন! দৈনিক বোনাস ৳${res.amount} আপনার মূল ওয়ালেটে যোগ হয়েছে (স্ট্রিক: ${res.streak} দিন)।`
          : `Success! Claimed ৳${res.amount} daily bonus (${res.streak}-day streak).`,
        'success'
      );
      onClose();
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
      setClaiming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
            <Gift className="w-7 h-7 animate-bounce" />
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {lang === 'bn' ? 'দৈনিক লগইন পুরস্কার!' : 'Daily Login Reward!'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs mx-auto">
            {lang === 'bn'
              ? 'প্রতিদিন প্ল্যাটফর্মে লগইন করে ফ্রি বোনাস সংগ্রহ করুন এবং আপনার স্ট্রিক বজায় রাখুন।'
              : 'Log in every day to claim your consistent engagement bonus and grow your streak!'}
          </p>
        </div>

        {/* Streak & Reward Highlight Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-amber-500/10 dark:from-emerald-500/20 dark:via-teal-500/20 dark:to-amber-500/20 border border-emerald-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'বর্তমান লগইন স্ট্রিক' : 'Current Streak'}
              </div>
              <div className="font-display font-bold text-base text-amber-700 dark:text-amber-300">
                {currentStreak} {lang === 'bn' ? 'দিন' : 'Days'}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {canClaimCheckIn
                ? (lang === 'bn' ? 'আজকের পুরস্কার' : 'Today Reward')
                : (lang === 'bn' ? 'পরবর্তী পুরস্কার' : 'Next Reward')}
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ৳{rewardAmount}
            </div>
          </div>
        </div>

        {/* Cooldown Alert Banner if already claimed */}
        {!canClaimCheckIn && (
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{lang === 'bn' ? 'পরবর্তী বোনাস উপলব্ধ হবে:' : 'Next bonus available in:'}</span>
            </div>
            <div className="font-mono font-bold text-sm text-slate-900 dark:text-white tabular-nums">
              {formatCountdown(remainingMs)}
            </div>
          </div>
        )}

        {/* 7-Day Cycle Grid */}
        <div className="grid grid-cols-7 gap-2">
          {DAILY_CHECKIN_REWARDS.map((amt, idx) => {
            const isToday = canClaimCheckIn ? idx === dayIndex : false;
            const isClaimedBefore = canClaimCheckIn ? idx < dayIndex : idx <= dayIndex;
            return (
              <div
                key={idx}
                className={`p-2 rounded-xl border text-center transition-all ${
                  isToday
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 shadow-sm scale-105 ring-2 ring-emerald-500/20'
                    : isClaimedBefore
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/30 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="text-[10px] font-medium opacity-80">
                  {lang === 'bn' ? 'দিন' : 'Day'} {idx + 1}
                </div>
                <div className="mt-1 font-mono text-xs font-bold tabular-nums flex flex-col items-center justify-center">
                  {isClaimedBefore ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 mb-0.5" />
                  ) : isToday ? (
                    <Sparkles className="w-3 h-3 text-amber-500 mb-0.5 animate-pulse" />
                  ) : null}
                  <span>৳{amt}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3 pt-2">
          <button
            onClick={handleClaim}
            disabled={claiming || !canClaimCheckIn || user.status !== 'active'}
            className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${
              canClaimCheckIn && user.status === 'active'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30 cursor-pointer active:scale-98'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shadow-none cursor-not-allowed'
            }`}
          >
            {canClaimCheckIn ? (
              <>
                <CalendarCheck2 className="w-5 h-5" />
                <span>
                  {claiming
                    ? lang === 'bn'
                      ? 'সংগ্রহ হচ্ছে...'
                      : 'Claiming...'
                    : lang === 'bn'
                    ? `আজকের ৳${rewardAmount} বোনাস সংগ্রহ করুন`
                    : `Claim Today's ৳${rewardAmount} Bonus`}
                </span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5 text-emerald-500" />
                <span>
                  {lang === 'bn'
                    ? 'আজকের বোনাস ইতোমধ্যে সংগৃহীত'
                    : 'Already Claimed for Today'}
                </span>
              </>
            )}
          </button>

          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
