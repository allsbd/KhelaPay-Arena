import React, { useState } from 'react';
import { AVATAR_PRESETS, Language, ThemeMode, UserPrivateInfo, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import {
  saveTwoFactorConfig,
  updatePaymentAccounts,
  updateUserPreferences
} from '../services/firestoreService';
import { createTotpSetup, TotpSetupPayload, verifyTotpToken } from '../utils/totp';
import { AvatarDisplay } from './AvatarDisplay';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Check, Copy, KeyRound, LogOut, ShieldCheck, ShieldOff, WifiOff } from 'lucide-react';

interface ProfileSecurityViewProps {
  user: UserProfile;
  privateInfo: UserPrivateInfo;
  lang: Language;
  theme: ThemeMode;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onSignOut?: () => void;
}

export const ProfileSecurityView: React.FC<ProfileSecurityViewProps> = ({
  user,
  privateInfo,
  lang,
  theme,
  onNotifyToast,
  onSignOut
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [bkashNumber, setBkashNumber] = useState(privateInfo.bkashNumber || '');
  const [nagadNumber, setNagadNumber] = useState(privateInfo.nagadNumber || '');
  const [rocketNumber, setRocketNumber] = useState(privateInfo.rocketNumber || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // 2FA setup state
  const [totpSetup, setTotpSetup] = useState<TotpSetupPayload | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [busy2fa, setBusy2fa] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      onNotifyToast(
        lang === 'bn'
          ? 'প্রোফাইল পরিবর্তন সংরক্ষণ করতে ইন্টারনেট সংযোগ প্রয়োজন।'
          : 'Internet connection is required to save profile changes.',
        'error'
      );
      return;
    }
    const cleanUser = username.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    if (cleanUser.length < 2) {
      onNotifyToast('Username must be at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserPreferences(user.uid, {
        displayName: displayName.trim() || user.displayName,
        username: cleanUser,
        bio: bio.trim(),
        avatarUrl
      });
      await updatePaymentAccounts(user.uid, {
        bkashNumber: bkashNumber.trim(),
        nagadNumber: nagadNumber.trim(),
        rocketNumber: rocketNumber.trim()
      });
      onNotifyToast(lang === 'bn' ? 'প্রোফাইল সংরক্ষিত হয়েছে!' : 'Profile & payout numbers saved!', 'success');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleBegin2FA = async () => {
    setBusy2fa(true);
    try {
      const payload = await createTotpSetup(privateInfo.email || `${user.username}@khelapay`);
      setTotpSetup(payload);
    } finally {
      setBusy2fa(false);
    }
  };

  const handleVerifyAndEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpSetup) return;
    if (!verifyTotpToken(totpSetup.secret, verifyCode)) {
      onNotifyToast(
        lang === 'bn' ? '৬-ডিজিটের কোডটি মিলেনি। আবার চেষ্টা করুন।' : 'Invalid 6-digit code. Please try again.',
        'error'
      );
      return;
    }
    setBusy2fa(true);
    try {
      await saveTwoFactorConfig(user.uid, user.username, true, totpSetup.secret, totpSetup.backupCodes);
      setTotpSetup(null);
      setVerifyCode('');
      onNotifyToast(
        lang === 'bn' ? 'টু-ফ্যাক্টর অথেনটিকেশন (2FA) সক্রিয় হয়েছে!' : '2FA activated successfully!',
        'success'
      );
    } finally {
      setBusy2fa(false);
    }
  };

  const handleDisable2FA = async () => {
    setBusy2fa(true);
    try {
      await saveTwoFactorConfig(user.uid, user.username, false, '', []);
      onNotifyToast(lang === 'bn' ? '২এফএ বন্ধ করা হয়েছে।' : '2FA has been disabled.', 'info');
    } finally {
      setBusy2fa(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.profile.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.profile.subtitle}</p>
        </div>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.nav.signOut}</span>
          </button>
        )}
      </div>

      {!isOnline && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'bn'
              ? 'অফলাইন মোড: আপনি আপনার সংরক্ষিত প্রোফাইল ও পেমেন্ট তথ্য দেখছেন। তথ্য পরিবর্তন বা ২এফএ আপডেট করতে ইন্টারনেট প্রয়োজন।'
              : 'Offline Mode: Viewing cached profile and payout details. Editing or updating 2FA requires an internet connection.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile & Payment Binding Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            <AvatarDisplay avatarUrl={avatarUrl} name={displayName} size="xl" />
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.profile.avatarLabel}</div>
              <div className="flex flex-wrap items-center gap-2">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAvatarUrl(preset)}
                    className={`p-0.5 rounded-full border-2 transition-colors cursor-pointer ${
                      avatarUrl === preset ? 'border-emerald-600' : 'border-transparent'
                    }`}
                  >
                    <AvatarDisplay avatarUrl={preset} name={displayName} size="md" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.profile.displayName}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={60}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.profile.username}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                maxLength={30}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">{t.profile.bio}</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={240}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.profile.languageLabel}
              </label>
              <div className="flex gap-2">
                {(['bn', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => updateUserPreferences(user.uid, { language: l })}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      lang === l
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {l === 'bn' ? 'বাংলা' : 'English'}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.profile.themeLabel}
              </label>
              <div className="flex gap-2">
                {(['light', 'dark'] as const).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => updateUserPreferences(user.uid, { theme: tm })}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors capitalize cursor-pointer ${
                      theme === tm
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="font-display font-semibold text-sm">{t.profile.paymentAccounts}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-[#E2136E] font-semibold">bKash</label>
                <input
                  type="text"
                  value={bkashNumber}
                  onChange={(e) => setBkashNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#F6921E] font-semibold">Nagad</label>
                <input
                  type="text"
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  placeholder="018XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#8C3494] font-semibold">Rocket</label>
                <input
                  type="text"
                  value={rocketNumber}
                  onChange={(e) => setRocketNumber(e.target.value)}
                  placeholder="019XXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile || !isOnline}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? t.common.loading : t.common.save}
          </button>
        </form>

        {/* TOTP Two-Factor Authentication Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display font-semibold text-lg">{t.profile.securityTitle}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t.profile.securityDesc}</p>
            </div>
            {privateInfo.twoFactorEnabled ? (
              <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
            ) : (
              <KeyRound className="w-6 h-6 text-amber-500 shrink-0" />
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">Email</span>
            <span className="font-mono font-medium truncate max-w-[200px]">{privateInfo.email}</span>
          </div>

          {privateInfo.twoFactorEnabled ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-300">
                {lang === 'bn'
                  ? 'আপনার অ্যাকাউন্টটি TOTP ২এফএ দ্বারা সুরক্ষিত। উইথড্রয়ালের সময় ৬-ডিজিট কোড প্রয়োজন হবে।'
                  : '2FA is active. Withdrawals require a 6-digit Authenticator or backup code.'}
              </div>

              {privateInfo.backupCodes && privateInfo.backupCodes.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {t.profile.backupCodesTitle}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {privateInfo.backupCodes.map((code) => (
                      <div
                        key={code}
                        className="px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs text-center"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleDisable2FA}
                disabled={busy2fa || !isOnline}
                className="w-full py-2.5 px-4 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <ShieldOff className="w-4 h-4" />
                {t.profile.disable2fa}
              </button>
            </div>
          ) : totpSetup ? (
            <form onSubmit={handleVerifyAndEnable2FA} className="space-y-4">
              <div className="flex flex-col items-center gap-3 p-4 rounded-lg bg-white border border-slate-200">
                <img src={totpSetup.qrDataUrl} alt="2FA QR Code" className="w-44 h-44" />
                <div className="flex items-center gap-2 text-xs text-slate-700 font-mono bg-slate-100 px-3 py-1.5 rounded">
                  <span className="truncate max-w-[180px]">{totpSetup.secret}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(totpSetup.secret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1500);
                    }}
                    className="text-emerald-600 cursor-pointer"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'অ্যাপ থেকে ৬-ডিজিট কোড দিন:' : 'Enter 6-digit code from Authenticator:'}
                </label>
                <input
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-center text-lg tracking-widest"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy2fa}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.profile.verify2faBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setTotpSetup(null)}
                  className="py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={handleBegin2FA}
              disabled={busy2fa || !isOnline}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {t.profile.enable2fa}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
