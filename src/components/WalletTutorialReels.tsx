import React, { useEffect, useMemo, useState } from 'react';
import { GatewaySettings, Language, PaymentGateway } from '../types';
import { useT } from '../i18n/translations';
import { soundFx } from '../utils/sound';
import {
  STEP_MIN_MS,
  StudioPhoneTopBar,
  VoiceEqualizer,
  VoiceToggleButton,
  useReelPlayback
} from './ReelStudioUI';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';

export type WalletReelMode = 'deposit' | 'withdraw';

interface WalletTutorialReelsProps {
  initialMode: WalletReelMode;
  activeGateway: PaymentGateway;
  gatewaySettings: GatewaySettings;
  lang: Language;
  onClose: () => void;
  onSwitchWalletMode: (mode: WalletReelMode) => void;
}


const TouchPointer: React.FC<{
  xPct: number;
  yPct: number;
  pressing: boolean;
}> = ({ xPct, yPct, pressing }) => (
  <div
    className="pointer-events-none absolute z-30 transition-all duration-300 ease-out"
    style={{
      left: `${xPct}%`,
      top: `${yPct}%`,
      transform: `translate(-50%, -50%) scale(${pressing ? 0.84 : 1})`
    }}
  >
    <div
      className={`w-11 h-11 rounded-full border-2 border-white/80 bg-white/20 transition-all duration-300 ${
        pressing ? 'scale-110 opacity-100' : 'scale-75 opacity-0'
      }`}
    />
    <div
      className={`w-6 h-6 rounded-full border-2 border-white shadow-[0_2px_10px_rgba(0,0,0,0.45)] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-colors duration-150 ${
        pressing ? 'bg-emerald-400/90' : 'bg-white/75'
      }`}
    />
  </div>
);


const WalletReelStage: React.FC<{
  mode: WalletReelMode;
  activeGateway: PaymentGateway;
  gatewaySettings: GatewaySettings;
  step: number;
  subProgress: number;
  elapsedSec: number;
  lang: Language;
}> = ({ mode, activeGateway, gatewaySettings, step, subProgress, elapsedSec, lang }) => {
  const isBn = lang === 'bn';
  const pressing = subProgress > 0.34 && subProgress < 0.56;
  const afterTap = subProgress >= 0.45;

  const merchantNumber =
    activeGateway === 'bkash'
      ? gatewaySettings.bkashMerchant
      : activeGateway === 'nagad'
      ? gatewaySettings.nagadMerchant
      : activeGateway === 'rocket'
      ? gatewaySettings.rocketMerchant
      : 'DBBL-AC-109220014881';

  const gwName =
    activeGateway === 'bkash'
      ? isBn
        ? 'বিকাশ'
        : 'bKash'
      : activeGateway === 'nagad'
      ? isBn
        ? 'নগদ'
        : 'Nagad'
      : activeGateway === 'rocket'
      ? isBn
        ? 'রকেট'
        : 'Rocket'
      : isBn
      ? 'ব্যাংক / কার্ড'
      : 'Bank / Card';

  const gwAccent =
    activeGateway === 'bkash'
      ? 'bg-[#E2136E]'
      : activeGateway === 'nagad'
      ? 'bg-[#F6921E]'
      : activeGateway === 'rocket'
      ? 'bg-[#8C3494]'
      : 'bg-slate-700';

  const balanceText =
    mode === 'deposit'
      ? step === 3 && afterTap
        ? '৳1,750.00'
        : '৳1,250.00'
      : step === 3 && afterTap
      ? '৳750.00'
      : '৳1,250.00';

  const renderDepositScreen = () => {
    if (step === 0) {
      // Step 01: Select Gateway & Copy Merchant Number
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">
              {isBn ? '১. পেমেন্ট মাধ্যম ও নম্বর কপি' : '1. Select Gateway & Copy Number'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'bkash', label: isBn ? 'বিকাশ' : 'bKash', color: 'text-pink-400' },
                { id: 'nagad', label: isBn ? 'নগদ' : 'Nagad', color: 'text-amber-400' },
                { id: 'rocket', label: isBn ? 'রকেট' : 'Rocket', color: 'text-purple-400' },
                { id: 'bank_card', label: isBn ? 'ব্যাংক' : 'Bank', color: 'text-slate-300' }
              ].map((g) => (
                <div
                  key={g.id}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    g.id === activeGateway
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  <span className={g.color}>{g.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="text-[11px] text-slate-400">
              {isBn ? 'ভেরিফায়েড মার্চেন্ট নম্বর:' : 'Verified Merchant Number:'}
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="font-mono font-bold text-sm text-white tabular-nums">
                {merchantNumber}
              </span>
              <span
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-all duration-150 ${
                  afterTap
                    ? 'bg-emerald-600 text-white scale-95'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                {afterTap ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {afterTap ? (isBn ? 'কপি হয়েছে' : 'Copied') : isBn ? 'কপি' : 'Copy'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {isBn
                ? `সর্বনিম্ন ডিপোজিট: ৳${gatewaySettings.minDeposit}`
                : `Min Deposit: ৳${gatewaySettings.minDeposit}`}
            </div>
          </div>

          <div className="text-center text-[11px] font-mono text-emerald-400">
            {afterTap
              ? isBn
                ? '✓ মার্চেন্ট নম্বর কপি হয়েছে'
                : '✓ Merchant Number Copied'
              : isBn
              ? 'কপি বাটনে ট্যাপ করুন'
              : 'Tap Copy button'}
          </div>

          <TouchPointer xPct={78} yPct={65} pressing={pressing} />
        </div>
      );
    }

    if (step === 1) {
      // Step 02: Mobile Wallet Send Money & Copy TrxID
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className={`rounded-xl p-3 ${gwAccent} text-white flex items-center justify-between`}>
            <div>
              <div className="text-xs font-bold">{gwName} App</div>
              <div className="text-[11px] opacity-90">
                {isBn ? 'সেন্ড মানি / ক্যাশ-ইন সফল' : 'Send Money / Cash In Successful'}
              </div>
            </div>
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 space-y-3 my-auto">
            <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
              <span className="text-slate-400">{isBn ? 'প্রাপক' : 'To'}</span>
              <span className="font-mono font-semibold tabular-nums">{merchantNumber}</span>
            </div>
            <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
              <span className="text-slate-400">{isBn ? 'পরিমাণ' : 'Amount'}</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">৳500.00</span>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">
                {isBn ? 'ট্রানজ্যাকশন আইডি (TrxID)' : 'Transaction ID (TrxID)'}
              </div>
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-emerald-500/40">
                <span className="font-mono font-bold text-sm text-emerald-300 tracking-wider">
                  BL9K4M2X8P
                </span>
                <span
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-all ${
                    afterTap ? 'bg-emerald-600 text-white scale-95' : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {afterTap ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {afterTap ? (isBn ? 'কপিড' : 'Copied') : isBn ? 'কপি' : 'Copy'}
                </span>
              </div>
            </div>
          </div>

          <div className="text-center text-[11px] font-mono text-emerald-400">
            {afterTap
              ? isBn
                ? '✓ TrxID কপি করা হয়েছে'
                : '✓ TrxID Copied to Clipboard'
              : isBn
              ? 'পেমেন্ট শেষে TrxID কপি করুন'
              : 'Copy TrxID after payment'}
          </div>

          <TouchPointer xPct={78} yPct={69} pressing={pressing} />
        </div>
      );
    }

    if (step === 2) {
      // Step 03: Fill Amount, Sender Number, TrxID
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className="text-xs font-semibold text-slate-300">
            {isBn ? '৩. তথ্য ও TrxID পূরণ করুন' : '3. Enter Amount, Sender & TrxID'}
          </div>

          <div className="space-y-2.5 my-auto">
            <div className="space-y-1">
              <div className="text-[11px] text-slate-400">{isBn ? 'পরিমাণ (৳)' : 'Amount (৳)'}</div>
              <div className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-sm font-bold text-white tabular-nums">
                500
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-slate-400">
                {isBn ? 'আপনার প্রেরক নম্বর' : 'Your Sender Number'}
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-sm text-slate-200 tabular-nums">
                01712-884920
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-slate-400">
                {isBn ? 'ট্রানজ্যাকশন আইডি (TrxID)' : 'Transaction ID (TrxID)'}
              </div>
              <div
                className={`px-3 py-2 rounded-lg font-mono text-sm tracking-wider border transition-all ${
                  afterTap
                    ? 'bg-emerald-950/40 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-500'
                }`}
              >
                {afterTap ? 'BL9K4M2X8P' : isBn ? 'এখানে পেস্ট করুন...' : 'Paste TrxID...'}
              </div>
            </div>
          </div>

          <div className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-center text-xs font-semibold text-slate-300">
            {isBn ? 'ডিপোজিট রিকোয়েস্ট পাঠান' : 'Submit Deposit Request'}
          </div>

          <TouchPointer xPct={52} yPct={68} pressing={pressing} />
        </div>
      );
    }

    // Step 04: Submit & Balance Updated
    return (
      <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">
            {isBn ? 'ব্যবহারযোগ্য ব্যালেন্স' : 'Available Balance'}
          </div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-400">
            {afterTap ? '৳1,750.00' : '৳1,250.00'}
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border space-y-2 my-auto transition-all duration-300 ${
            afterTap
              ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-100'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2
              className={`w-4 h-4 ${afterTap ? 'text-emerald-400' : 'text-slate-500'}`}
            />
            <span>
              {afterTap
                ? isBn
                  ? 'ডিপোজিট অনুমোদিত! +৳৫০০ যুক্ত হয়েছে'
                  : 'Deposit Verified! +৳500 Credited'
                : isBn
                ? 'সাবমিট বাটনে ক্লিক করুন'
                : 'Tap Submit to queue verification'}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {gwName} · TrxID: BL9K4M2X8P
          </div>
        </div>

        <div
          className={`py-2.5 rounded-lg text-center text-xs font-semibold transition-all duration-150 ${
            pressing
              ? 'scale-95 bg-emerald-500 text-slate-950'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {afterTap
            ? isBn
              ? '✓ রিকোয়েস্ট সম্পন্ন'
              : '✓ Request Submitted'
            : isBn
            ? 'ডিপোজিট রিকোয়েস্ট পাঠান'
            : 'Submit Deposit Request'}
        </div>

        <TouchPointer xPct={50} yPct={88} pressing={pressing} />
      </div>
    );
  };

  const renderWithdrawScreen = () => {
    if (step === 0) {
      // Step 01: Switch to Fast Withdraw & Select Gateway
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-semibold">
            <div className="py-1.5 rounded text-center text-slate-400">
              {isBn ? 'ডিপোজিট' : 'Deposit'}
            </div>
            <div className="py-1.5 rounded bg-slate-800 text-amber-400 text-center flex items-center justify-center gap-1">
              <ArrowUpRight className="w-3 h-3" />
              {isBn ? 'উইথড্রয়াল' : 'Fast Withdraw'}
            </div>
          </div>

          <div className="space-y-2 my-auto">
            <div className="text-xs font-semibold text-slate-300">
              {isBn ? 'পেআউট গেটওয়ে বেছে নিন:' : 'Choose Payout Gateway:'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'bkash', label: isBn ? 'বিকাশ' : 'bKash', color: 'text-pink-400' },
                { id: 'nagad', label: isBn ? 'নগদ' : 'Nagad', color: 'text-amber-400' },
                { id: 'rocket', label: isBn ? 'রকেট' : 'Rocket', color: 'text-purple-400' },
                { id: 'bank_card', label: isBn ? 'ব্যাংক' : 'Bank', color: 'text-slate-300' }
              ].map((g) => (
                <div
                  key={g.id}
                  className={`p-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    g.id === activeGateway && afterTap
                      ? 'border-emerald-400 bg-emerald-500/15 scale-95'
                      : g.id === activeGateway
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                  }`}
                >
                  <span className={g.color}>{g.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400 tabular-nums">
            {isBn
              ? `সর্বনিম্ন উইথড্রয়াল: ৳${gatewaySettings.minWithdraw}`
              : `Minimum withdrawal: ৳${gatewaySettings.minWithdraw}`}
          </div>

          <TouchPointer xPct={32} yPct={46} pressing={pressing} />
        </div>
      );
    }

    if (step === 1) {
      // Step 02: Enter Amount & Receiving Wallet Number
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className="text-xs font-semibold text-slate-300">
            {isBn ? '২. পরিমাণ ও প্রাপক নম্বর লিখুন' : '2. Enter Amount & Wallet Number'}
          </div>

          <div className="space-y-3 my-auto">
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">{isBn ? 'পরিমাণ (৳)' : 'Amount (৳)'}</div>
              <div className="px-3 py-2 rounded-lg bg-slate-900 border border-emerald-500/50 font-mono text-base font-bold text-white tabular-nums">
                {afterTap ? '500' : '300'}
              </div>
              <div className="flex gap-1.5">
                {[100, 300, 500, 1000].map((amt) => (
                  <span
                    key={amt}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                      amt === 500 && afterTap
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    ৳{amt}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">
                {isBn ? 'টাকা গ্রহণের নম্বর' : 'Receiving Wallet Number'}
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-sm text-emerald-300 tabular-nums">
                01712-884920
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-400">
            {gwName} · {isBn ? '১১-ডিজিট নম্বর যাচাই' : '11-digit payout check'}
          </div>

          <TouchPointer xPct={60} yPct={45} pressing={pressing} />
        </div>
      );
    }

    if (step === 2) {
      // Step 03: 6-digit 2FA Security Code
      return (
        <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>{isBn ? '৩. ২এফএ (2FA) নিরাপত্তা কোড' : '3. 2FA Security Verification'}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3 my-auto">
            <div className="text-[11px] text-slate-300">
              {isBn
                ? 'Authenticator অ্যাপ থেকে ৬-ডিজিটের কোড লিখুন:'
                : 'Enter 6-digit code from Authenticator:'}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {['4', '8', '2', '9', '1', '5'].map((digit, i) => (
                <div
                  key={i}
                  className={`aspect-square rounded-lg border flex items-center justify-center font-mono text-sm font-bold transition-all ${
                    afterTap
                      ? 'bg-emerald-950/50 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-slate-700 text-slate-500'
                  }`}
                >
                  {afterTap ? digit : '•'}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {isBn ? 'আপনার পেআউট সুরক্ষিত' : 'Protected by TOTP 2FA'}
              </span>
            </div>
          </div>

          <div className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-center text-xs font-semibold text-slate-300">
            {isBn ? 'দ্রুত উইথড্রয়াল অনুরোধ করুন' : 'Request Fast Withdrawal'}
          </div>

          <TouchPointer xPct={50} yPct={52} pressing={pressing} />
        </div>
      );
    }

    // Step 04: Submit & Pending Lock -> Completed Payout
    return (
      <div className="relative flex-1 bg-slate-950 p-3.5 flex flex-col justify-between text-white">
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">
              {isBn ? 'ব্যবহারযোগ্য' : 'Available'}
            </div>
            <div className="text-base font-mono font-bold text-emerald-400 tabular-nums">
              {afterTap ? '৳750.00' : '৳1,250.00'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">
              {isBn ? 'প্রসেসিং লক' : 'Pending Lock'}
            </div>
            <div className="text-base font-mono font-bold text-amber-400 tabular-nums">
              {afterTap ? '৳500.00' : '৳0.00'}
            </div>
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border space-y-2 my-auto transition-all duration-300 ${
            afterTap
              ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-100'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2
              className={`w-4 h-4 ${afterTap ? 'text-emerald-400' : 'text-slate-500'}`}
            />
            <span>
              {afterTap
                ? isBn
                  ? `৳৫০০ পেআউট সম্পন্ন (${gwName})`
                  : `৳500 Settled via ${gwName}`
                : isBn
                ? 'অনুরোধ সাবমিট করুন'
                : 'Tap to submit withdrawal'}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {isBn ? 'প্রাপক: 01712-884920' : 'To: 01712-884920'}
          </div>
        </div>

        <div
          className={`py-2.5 rounded-lg text-center text-xs font-semibold transition-all duration-150 ${
            pressing
              ? 'scale-95 bg-emerald-500 text-slate-950'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {afterTap
            ? isBn
              ? '✓ উইথড্রয়াল সাবমিট হয়েছে'
              : '✓ Withdrawal Queued'
            : isBn
            ? 'দ্রুত উইথড্রয়াল অনুরোধ করুন'
            : 'Request Fast Withdrawal'}
        </div>

        <TouchPointer xPct={50} yPct={88} pressing={pressing} />
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950">
      <StudioPhoneTopBar
        title={
          mode === 'deposit'
            ? isBn
              ? 'ওয়ালেট · ডিপোজিট'
              : 'Wallet · Deposit'
            : isBn
            ? 'ওয়ালেট · উইথড্রয়াল'
            : 'Wallet · Withdraw'
        }
        balanceText={balanceText}
        elapsedSec={elapsedSec}
        timeStr="07:40"
      />
      {mode === 'deposit' ? renderDepositScreen() : renderWithdrawScreen()}
    </div>
  );
};

export const WalletTutorialReels: React.FC<WalletTutorialReelsProps> = ({
  initialMode,
  activeGateway,
  gatewaySettings,
  lang,
  onClose,
  onSwitchWalletMode
}) => {
  const t = useT(lang);
  const [mode, setMode] = useState<WalletReelMode>(initialMode);

  const tutorial = mode === 'deposit' ? t.wallet.depositTutorial : t.wallet.withdrawTutorial;
  const steps = tutorial.steps;
  const title = mode === 'deposit' ? t.wallet.depositReelTitle : t.wallet.withdrawReelTitle;

  const {
    step,
    totalSteps,
    subProgress,
    isPlaying,
    finished,
    voiceOn,
    soundOn,
    isSpeaking,
    goStep,
    handleReplay,
    togglePlayPause,
    toggleVoice,
    toggleSound
  } = useReelPlayback({
    activeKey: mode,
    steps,
    tip: tutorial.tip,
    lang
  });

  const toggleMode = () => {
    soundFx.click();
    setMode((prev) => (prev === 'deposit' ? 'withdraw' : 'deposit'));
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goStep(step + 1);
      else if (e.key === 'ArrowLeft') goStep(step - 1);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') toggleMode();
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const currentStepText = useMemo(() => steps[step] ?? '', [steps, step]);
  const totalSec = Math.round((totalSteps * STEP_MIN_MS) / 1000);
  const elapsedSec = Math.min(
    totalSec,
    Math.floor(((step + subProgress) * STEP_MIN_MS) / 1000)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex items-center justify-center gap-5 w-full max-w-2xl">
        <div className="relative w-full max-w-[390px] h-[min(92vh,760px)] aspect-[9/16] rounded-[34px] overflow-hidden bg-slate-950 border-[4px] border-slate-700/90 ring-1 ring-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col justify-between select-none">
          {/* Top Progress & Studio Controls */}
          <div className="relative z-20 px-3.5 pt-3 pb-2.5 bg-slate-950/95 border-b border-white/10 space-y-2.5">
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
            >
              {steps.map((_, idx) => {
                const fill = idx < step ? 100 : idx === step ? Math.min(100, subProgress * 100) : 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goStep(idx)}
                    aria-label={`${t.games.reelStepLabel} ${idx + 1}`}
                    className="h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                  >
                    <div
                      className="h-full bg-emerald-400 transition-[width] duration-75"
                      style={{ width: `${fill}%` }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
                  {mode === 'deposit' ? (
                    <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{title}</div>
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
                    00:{String(elapsedSec).padStart(2, '0')} / 00:{String(totalSec).padStart(2, '0')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <VoiceToggleButton
                  voiceOn={voiceOn}
                  onToggle={toggleVoice}
                  labelOn={t.games.voiceOn}
                  labelOff={t.games.voiceOff}
                />
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? t.games.reelPause : t.games.reelPlay}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundOn ? t.common.soundOff : t.common.soundOn}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.common.close}
                  className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Center Animated Screen-Recording Stage */}
          <div className="relative flex-1 overflow-hidden">
            <WalletReelStage
              mode={mode}
              activeGateway={activeGateway}
              gatewaySettings={gatewaySettings}
              step={step}
              subProgress={subProgress}
              elapsedSec={elapsedSec}
              lang={lang}
            />

            {!isPlaying && (
              <div className="pointer-events-none absolute inset-0 z-20 bg-slate-950/35 flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-slate-950/85 border border-white/25 flex items-center justify-center text-white shadow-xl">
                  {finished ? <RotateCcw className="w-6 h-6" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => goStep(step - 1)}
              aria-label="Previous step"
              className="absolute inset-y-0 left-0 w-1/4 z-20 cursor-pointer bg-transparent"
            />
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? t.games.reelPause : t.games.reelPlay}
              className="absolute inset-y-0 left-1/4 w-1/2 z-20 cursor-pointer bg-transparent"
            />
            <button
              type="button"
              onClick={() => goStep(step + 1)}
              aria-label="Next step"
              className="absolute inset-y-0 right-0 w-1/4 z-20 cursor-pointer bg-transparent"
            />
          </div>

          {/* Bottom Studio Caption Deck & Thumb-Zone Actions */}
          <div className="relative z-20 bg-gradient-to-t from-slate-950 via-slate-950/95 to-slate-950/85 px-4 pt-3 pb-4 space-y-2.5 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-emerald-400 font-semibold">
                {t.games.reelStepLabel} 0{step + 1} / 0{totalSteps}
              </span>
              <VoiceEqualizer
                active={voiceOn && isSpeaking && isPlaying}
                label={t.games.voiceNarrating}
              />
              <span className="text-slate-400">{mode === 'deposit' ? '1 / 2' : '2 / 2'}</span>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <p className="text-[13px] font-medium text-white leading-relaxed">
                {currentStepText}
              </p>
            </div>

            {step === totalSteps - 1 && (
              <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/25 px-3 py-2 text-xs text-slate-200 leading-relaxed">
                <strong className="text-emerald-400 font-semibold">
                  {t.games.tutorialTipLabel}:
                </strong>{' '}
                {tutorial.tip}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goStep(step - 1)}
                  disabled={step === 0}
                  aria-label="Previous step"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={finished ? handleReplay : () => goStep(step + 1)}
                  aria-label={finished ? t.games.reelReplay : 'Next step'}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  {finished ? <RotateCcw className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleMode}
                  className="min-h-[44px] px-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap sm:hidden cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'deposit' ? t.wallet.withdrawTab : t.wallet.depositTab}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSwitchWalletMode(mode);
                  onClose();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  {mode === 'deposit' ? t.common.depositBtn : t.common.withdrawBtn}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Side Rail for Switching Deposit <-> Withdraw Reels */}
        <div className="hidden sm:flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={toggleMode}
            aria-label={t.wallet.depositTab}
            className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
            title={mode === 'deposit' ? t.wallet.withdrawTab : t.wallet.depositTab}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
            {mode === 'deposit' ? '1/2' : '2/2'}
          </div>
          <button
            type="button"
            onClick={toggleMode}
            aria-label={t.wallet.withdrawTab}
            className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
            title={mode === 'deposit' ? t.wallet.withdrawTab : t.wallet.depositTab}
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReplay}
            aria-label={t.games.reelReplay}
            className="mt-2 min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
            title={t.games.reelReplay}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-h-[44px] min-w-[44px] rounded-full border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            title={t.common.close}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
