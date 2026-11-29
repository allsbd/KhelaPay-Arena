import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Language, SupportMessage, SupportTicket, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import { createSupportTicket, sendSupportMessage } from '../services/firestoreService';
import { HelpCircle, MessageSquare, Plus, Search, Send } from 'lucide-react';

interface SupportHelpViewProps {
  user: UserProfile;
  tickets: SupportTicket[];
  lang: Language;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const FAQS = [
  {
    qBn: 'বিকাশ বা নগদ ডিপোজিট কতক্ষণে যুক্ত হয়?',
    aBn: 'ডিপোজিট করার সময় সঠিক TrxID ও প্রেরক নম্বর দিলে অ্যাডমিন ফিন্যান্স টিম সাধারণত ২–১০ মিনিটের মধ্যে যাচাই করে ব্যালেন্স যুক্ত করে দেয়।',
    qEn: 'How fast are bKash & Nagad deposits verified?',
    aEn: 'Once you submit a valid TrxID and sender number, our finance team verifies and credits your wallet typically within 2–10 minutes.'
  },
  {
    qBn: 'উইথড্রয়াল করতে ২এফএ (2FA) কেন প্রয়োজন?',
    aBn: 'আপনার অর্থের সর্বোচ্চ নিরাপত্তার জন্য ২এফএ চালু থাকলে উইথড্রয়ালের আগে ৬-ডিজিট কোড যাচাই করা হয়, যাতে কেউ অননুমোদিতভাবে টাকা তুলতে না পারে।',
    qEn: 'Why enable 2FA for withdrawals?',
    aEn: 'TOTP Two-Factor Authentication ensures only you can authorize withdrawals from your wallet, even if a device is left unlocked.'
  },
  {
    qBn: 'টুর্নামেন্ট পুরস্কার কীভাবে বিতরণ করা হয়?',
    aBn: 'টুর্নামেন্টের সময় শেষ হওয়ার পর লিডারবোর্ডের শীর্ষ খেলোয়াড়দের ওয়ালেটে পুরস্কার স্বয়ংক্রিয়ভাবে ক্রেডিট হয় এবং ট্রানজ্যাকশন লেজারে রেকর্ড থাকে।',
    qEn: 'How are tournament prizes distributed?',
    aEn: 'Top leaderboard ranks receive prize pool shares directly into their wallet balance with a transparent ledger entry.'
  },
  {
    qBn: 'উইথড্রয়াল বাতিল হলে টাকা কি ফেরত আসে?',
    aBn: 'হ্যাঁ, কোনো কারণে উইথড্রয়াল রিকোয়েস্ট বাতিল হলে লক করা সম্পূর্ণ অর্থ স্বয়ংক্রিয়ভাবে আপনার ব্যবহারযোগ্য ব্যালেন্সে ফেরত চলে আসে।',
    qEn: 'What happens if a withdrawal request is rejected?',
    aEn: 'The locked amount is automatically refunded back to your available wallet balance immediately upon rejection.'
  }
];

export const SupportHelpView: React.FC<SupportHelpViewProps> = ({
  user,
  tickets,
  lang,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [faqSearch, setFaqSearch] = useState('');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(tickets[0] || null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [replyText, setReplyText] = useState('');

  // New ticket form
  const [showNewForm, setShowNewForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('payment');
  const [firstMsg, setFirstMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedTicket && tickets.length > 0) {
      setSelectedTicket(tickets[0]);
    } else if (selectedTicket) {
      const updated = tickets.find((tk) => tk.id === selectedTicket.id);
      if (updated) setSelectedTicket(updated);
    }
  }, [tickets, selectedTicket]);

  useEffect(() => {
    if (!selectedTicket) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'supportTickets', selectedTicket.id, 'messages'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as SupportMessage));
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `supportTickets/${selectedTicket.id}/messages`)
    );
    return () => unsub();
  }, [selectedTicket?.id]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !firstMsg.trim()) return;
    setBusy(true);
    try {
      await createSupportTicket(user, subject, category, firstMsg);
      setSubject('');
      setFirstMsg('');
      setShowNewForm(false);
      onNotifyToast(
        lang === 'bn' ? 'সাপোর্ট চ্যাট শুরু হয়েছে!' : 'Support ticket opened!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Error creating ticket', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    const text = replyText.trim();
    setReplyText('');
    try {
      await sendSupportMessage(selectedTicket, user.uid, user.displayName, 'user', text);
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to send message', 'error');
    }
  };

  const filteredFaqs = FAQS.filter((item) => {
    const q = faqSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.qBn.toLowerCase().includes(q) ||
      item.aBn.toLowerCase().includes(q) ||
      item.qEn.toLowerCase().includes(q) ||
      item.aEn.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.support.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.support.subtitle}</p>
        </div>

        <button
          onClick={() => setShowNewForm((s) => !s)}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t.support.newTicket}
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreateTicket}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.support.subject}
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                placeholder={lang === 'bn' ? 'যেমন: বিকাশ ডিপোজিট TrxID যাচাই' : 'e.g. bKash TrxID verification'}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t.support.category}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="payment">Payment / bKash / Nagad</option>
                <option value="tournament">Tournament</option>
                <option value="security">2FA / Security</option>
                <option value="account">Account</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <textarea
              rows={3}
              value={firstMsg}
              onChange={(e) => setFirstMsg(e.target.value)}
              required
              placeholder={t.support.messagePlaceholder}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busy ? t.common.loading : t.common.submit}
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Live Support Chat Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-display font-semibold text-sm">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'bn' ? 'আপনার সাপোর্ট চ্যাটসমূহ' : 'Your Support Threads'}</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
            {tickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">{t.support.noTickets}</div>
            ) : (
              tickets.map((tk) => (
                <button
                  key={tk.id}
                  onClick={() => setSelectedTicket(tk)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selectedTicket?.id === tk.id
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="capitalize">{tk.category}</span>
                    <span className="font-semibold capitalize text-emerald-600 dark:text-emerald-400">
                      {tk.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="font-semibold text-sm mt-1 truncate">{tk.subject}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{tk.lastMessage}</div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[430px]">
          {selectedTicket ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <div className="font-display font-semibold text-sm">{selectedTicket.subject}</div>
                  <div className="text-xs text-slate-500 capitalize">
                    {selectedTicket.category} · {selectedTicket.status.replace('_', ' ')}
                  </div>
                </div>
              </div>

              <div className="flex-1 p-5 overflow-y-auto space-y-3">
                {messages.map((m) => {
                  const isMe = m.senderRole === 'user';
                  return (
                    <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <div className="text-[11px] text-slate-400 mb-1">
                        {m.senderName} {m.senderRole === 'staff' ? '(Support)' : ''}
                      </div>
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm leading-relaxed ${
                          isMe
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={selectedTicket.status === 'resolved'}
                  placeholder={
                    selectedTicket.status === 'resolved'
                      ? lang === 'bn'
                        ? 'এই টিকেটটি সমাধান হয়েছে'
                        : 'This ticket is resolved'
                      : t.support.messagePlaceholder
                  }
                  className="flex-1 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={selectedTicket.status === 'resolved' || !replyText.trim()}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {t.support.sendMessage}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <MessageSquare className="w-8 h-8 text-slate-400" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'সরাসরি সাপোর্টের সাথে কথা বলতে একটি নতুন চ্যাট শুরু করুন।'
                  : 'Start a new support thread to chat directly with our team.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Help Center FAQ */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-display font-semibold text-base">
            <HelpCircle className="w-5 h-5 text-emerald-600" />
            <span>{t.support.faqTitle}</span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              placeholder={t.common.search}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFaqs.map((faq, idx) => (
            <div
              key={idx}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                {lang === 'bn' ? faq.qBn : faq.qEn}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn' ? faq.aBn : faq.aEn}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
