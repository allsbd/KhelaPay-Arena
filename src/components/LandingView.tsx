import React from 'react';
import { Language, ThemeMode } from '../types';
import { useT } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { ArrowRight, Globe, Moon, ShieldCheck, Smartphone, Sun, Trophy, Wallet, WifiOff } from 'lucide-react';

interface LandingViewProps {
  lang: Language;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSignIn: () => void;
  onAdminSignIn?: () => void;
  signingIn: boolean;
  offlineSnapshotAvailable?: boolean;
  onEnterOfflineView?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onSignIn,
  onAdminSignIn,
  signingIn,
  offlineSnapshotAvailable = false,
  onEnterOfflineView
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();

  const showcaseGames = [
    {
      id: 'cards21',
      title: t.games.cards21.name,
      desc: t.games.cards21.desc,
      meta: lang === 'bn' ? '২.৫x সর্বোচ্চ পেআউট · তাৎক্ষণিক সেটেলমেন্ট' : 'Up to 2.5x Payout · Instant Settlement',
      img: '/src/assets/images/game_card_felt_1795969515631.jpg'
    },
    {
      id: 'treasure_grid',
      title: t.games.treasureGrid.name,
      desc: t.games.treasureGrid.desc,
      meta: lang === 'bn' ? '৫x৫ ট্যাকটিক্যাল গ্রিড · যেকোনো সময় ক্যাশআউট' : '5x5 Tactical Grid · Cash Out Anytime',
      img: '/src/assets/images/game_treasure_grid_1795969515945.jpg'
    },
    {
      id: 'mosaic_2048',
      title: t.games.mosaic2048.name,
      desc: t.games.mosaic2048.desc,
      meta: lang === 'bn' ? 'টুর্নামেন্ট সাপোর্ট · ২.২x মাইলস্টোন' : 'Tournament Enabled · 2.2x Milestones',
      img: '/src/assets/images/game_puzzle_mosaic_1795969516682.jpg'
    },
    {
      id: 'memory_flip',
      title: t.games.memoryFlip.name,
      desc: t.games.memoryFlip.desc,
      meta: lang === 'bn' ? '৪x৪ মেমোরি ম্যাট্রিক্স · ২.২x পর্যন্ত' : '4x4 Memory Matrix · Up to 2.2x',
      img: '/src/assets/images/game_memory_matrix_1795975220485.jpg'
    },
    {
      id: 'dice_duel',
      title: t.games.diceDuel.name,
      desc: t.games.diceDuel.desc,
      meta: lang === 'bn' ? 'ট্যাকটিক্যাল ডাইস · ৩.৫x লাকি ৭' : 'Tactical Dice · 3.5x Lucky 7',
      img: '/src/assets/images/game_tactical_dice_1795975221910.jpg'
    },
    {
      id: 'color_reflex',
      title: t.games.colorReflex.name,
      desc: t.games.colorReflex.desc,
      meta: lang === 'bn' ? '২৫ সেকেন্ড রিফ্লেক্স · ২.৪x পর্যন্ত' : '25s Reflex Sprint · Up to 2.4x',
      img: '/src/assets/images/game_chroma_reflex_1795975221718.jpg'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#games" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              {t.landing.navGames}
            </a>
            <a href="#tournaments" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              {t.landing.navTournaments}
            </a>
            <a href="#payments" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              {t.landing.navPayments}
            </a>
            <a href="#help" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
              {t.landing.navHelp}
            </a>
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                if (onAdminSignIn) onAdminSignIn();
                else onSignIn();
              }}
              className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {t.nav.admin}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                if (onAdminSignIn) onAdminSignIn();
                else onSignIn();
              }}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}
            </a>
            <button
              onClick={onSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {signingIn ? t.common.loading : t.landing.ctaSignIn}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="max-w-7xl mx-auto px-6 py-12 space-y-20">
        {/* Hero Split Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {t.landing.heroKicker}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={onToggleLang}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'English' : 'বাংলা'}
                  </button>
                  <button
                    onClick={onToggleTheme}
                    aria-label="Toggle theme"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15]"
                style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
              >
                {t.landing.heroTitle}
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                {t.landing.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={onSignIn}
                  disabled={signingIn || !isOnline}
                  className="px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {t.landing.heroPrimaryCta}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#games"
                  className="px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  {t.landing.heroSecondaryCta}
                </a>
                <PWAInstallButton lang={lang} />
              </div>

              {!isOnline && offlineSnapshotAvailable && onEnterOfflineView && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <WifiOff className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'bn'
                        ? 'আপনি এখন অফলাইনে আছেন। আপনার সংরক্ষিত প্রোফাইল ও লেনদেনের ইতিহাস দেখতে পারবেন।'
                        : 'You are currently offline. View your cached profile and past transaction history.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onEnterOfflineView}
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'bn' ? 'অফলাইন প্রোফাইল ও লেজার দেখুন' : 'Open Offline Profile & Ledger'}
                  </button>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>bKash Merchant</span>
              <span aria-hidden="true">·</span>
              <span>Nagad Wallet</span>
              <span aria-hidden="true">·</span>
              <span>Rocket</span>
              <span aria-hidden="true">·</span>
              <span>TOTP 2FA Verified</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
              <img
                src="/src/assets/images/arena_hero_banner_1795969515989.jpg"
                alt="KhelaPay competitive esports arena and tournament trophy"
                referrerPolicy="no-referrer"
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <div className="text-xs font-mono text-emerald-300">
                    {lang === 'bn' ? 'লাইভ টুর্নামেন্ট প্রাইজ পুল' : 'Active Tournament Pools'}
                  </div>
                  <div className="text-lg font-display font-semibold">
                    {lang === 'bn' ? 'প্রতিদিন নতুন স্কিল কাপ ও দ্রুত ক্যাশআউট' : 'Daily Skill Cups & Instant Settlement'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Capability Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
            <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div className="font-display font-semibold text-base">{t.landing.statGateways}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'বিকাশ ও নগদে TrxID ভেরিফিকেশনের মাধ্যমে নিরাপদ ডিপোজিট ও দ্রুত উইথড্রয়াল।'
                : 'Verified TrxID deposits and fast payout processing via bKash, Nagad & Rocket.'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
            <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div className="font-display font-semibold text-base">{t.landing.statGames}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'কার্ড ২১, এমারেল্ড গ্রিড, ২০৪৮, মেমোরি ম্যাট্রিক্স, ডাইস ডুয়েল ও স্পিড/রিফ্লেক্স—লাইভ লিডারবোর্ডসহ।'
                : 'Cards 21, Emerald Grid, 2048, Memory Matrix, Dice Duel, Speed Blitz & Chroma Reflex.'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div className="font-display font-semibold text-base">{t.landing.statSecurity}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'অথেনটিকেটর অ্যাপ ২এফএ, ব্যাকআপ কোড এবং প্রতিটি টাকার স্বচ্ছ লেজার।'
                : 'RFC-6238 Authenticator 2FA, recovery codes, and immutable transaction logs.'}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
            <Smartphone className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <div className="font-display font-semibold text-base">{t.landing.statPayoutSpeed}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'bn'
                ? 'মোবাইল ও ডেস্কটপ—সব ডিভাইসে দ্রুত লোডিং এবং ইন-অ্যাপ লাইভ চ্যাট সাপোর্ট।'
                : 'Responsive performance across mobile and desktop with real-time support chat.'}
            </p>
          </div>
        </section>

        {/* Games Showcase */}
        <section id="games" className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {t.landing.gamesTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.landing.gamesSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {showcaseGames.map((g) => (
              <div
                key={g.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[4/3] bg-slate-800 overflow-hidden">
                  <img
                    src={g.img}
                    alt={g.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">{g.meta}</div>
                    <h3 className="font-display text-lg font-semibold">{g.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{g.desc}</p>
                  </div>
                  <button
                    onClick={onSignIn}
                    className="mt-3 w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-emerald-600 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.common.playNow}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tournaments & Payments Split */}
        <section id="tournaments" className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-2xl font-bold">{t.tournaments.title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.tournaments.subtitle}
            </p>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="py-3 flex items-center justify-between">
                <span>{lang === 'bn' ? 'ঢাকা টাইল ২০৪৮ চ্যাম্পিয়নশিপ' : 'Dhaka Tile 2048 Championship'}</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ৳2,500 Pool
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>{lang === 'bn' ? 'রয়্যাল ২১ উইকেন্ড কাপ' : 'Royal 21 Weekend Cup'}</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ৳5,000 Pool
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span>{lang === 'bn' ? 'র‍্যাপিড লজিক ও ম্যাথ স্প্রিন্ট' : 'Rapid Logic & Math Sprint'}</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  Free · ৳1,000 Pool
                </span>
              </div>
            </div>
          </div>

          <div
            id="payments"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4"
          >
            <h2 className="font-display text-2xl font-bold">{t.landing.paymentsTitle}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.landing.paymentsSubtitle}
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                <div className="font-display font-bold text-[#E2136E] text-lg">bKash</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'bn' ? 'TrxID ভেরিফায়েড ডিপোজিট ও দ্রুত ক্যাশআউট' : 'TrxID verified deposit & fast payout'}
                </div>
              </div>
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                <div className="font-display font-bold text-[#F6921E] text-lg">Nagad</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'bn' ? 'ইনস্ট্যান্ট এজেন্ট ও মার্চেন্ট সাপোর্ট' : 'Instant merchant & wallet payout'}
                </div>
              </div>
            </div>
            <div id="help" className="pt-3 text-sm text-slate-600 dark:text-slate-400">
              {t.landing.helpSubtitle}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} {t.brand}</span>
          <span>
            {lang === 'bn'
              ? 'দক্ষতা-ভিত্তিক গেমিং · স্বচ্ছ লেজার · ২এফএ সুরক্ষা'
              : 'Skill-Based Gaming · Transparent Ledger · 2FA Protected'}
          </span>
        </div>
      </footer>
    </div>
  );
};
