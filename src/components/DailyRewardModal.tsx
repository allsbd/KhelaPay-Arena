import React, { useState } from 'react';
import { DAILY_CHECKIN_REWARDS, Language, UserProfile } from '../types';
import { claimDailyCheckIn } from '../services/firestoreService';
import { soundFx } from '../utils/sound';
import { CalendarCheck2, Check, Flame, Gift, Sparkles, X } from 'lucide-react';

interface DailyRewardModalProps {
  user: UserProfile;
  lang: Language;
  onClose: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  user,
  lang,
  onClose,
  onNotifyToast
}) => {
  const [claiming, setClaiming] = useState(false);

  const currentStreak = user.checkInStreak || 0;
  // If streak is at 0 or starting new cycle
  const nextStreak = currentStreak + 1;
  const dayIndex = (currentStreak % DAILY_CHECKIN_REWARDS.length);
  const rewardAmount = DAILY_CHECKIN_REWARDS[dayIndex];

  const handleClaim = async () => {
    if (claiming) return;
    setClaiming(true);
    try {
      const res = await claimDailyCheckIn(user);
      soundFx.cash();
      onNotifyToast(
        lang === 'bn'
          ? `অভিনন্দন! দৈনিক চেক-ইন বোনাস ৳${res.amount} ওয়ালেটে যোগ হয়েছে (স্ট্রিক: ${res.streak} দিন)।`
          : `Success! Claimed ৳${res.amount} daily check-in bonus (${res.streak}-day streak).`,
        'success'
      );
      onClose();
    } catch (err) {
      onNotifyToast(
        err instanceof Error ? err.message : lang === 'bn' ? 'বোনাস সংগ্রহ ব্যর্থ হয়েছে।' : 'Failed to claim daily reward.',
        'error'
      );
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
              {lang === 'bn' ? 'আজকের পুরস্কার' : 'Today Reward'}
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ৳{rewardAmount}
            </div>
          </div>
        </div>

        {/* 7-Day Cycle Grid */}
        <div className="grid grid-cols-7 gap-2">
          {DAILY_CHECKIN_REWARDS.map((amt, idx) => {
            const isToday = idx === dayIndex;
            const isClaimedBefore = idx < dayIndex;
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
            disabled={claiming || user.status !== 'active'}
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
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
          </button>

          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors cursor-pointer"
          >
            {lang === 'bn' ? 'পরে সংগ্রহ করুন' : 'Claim Later'}
          </button>
        </div>
      </div>
    </div>
  );
};
