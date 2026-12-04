import React, { useMemo, useState } from 'react';
import {
  DEFAULT_GAME_SETTINGS,
  DEFAULT_PUBLIC_PANEL_SETTINGS,
  GameControlSettings,
  GameId,
  Language,
  PublicPanelSettings,
  ThemeMode
} from '../types';
import { useT } from '../i18n/translations';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { GAME_CATALOG } from '../utils/gameCatalog';
import {
  AlertTriangle,
  ArrowRight,
  Gamepad2,
  Globe,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trophy,
  Wallet,
  WifiOff
} from 'lucide-react';

interface LandingViewProps {
  lang: Language;
  theme: ThemeMode;
  publicSettings?: PublicPanelSettings;
  gameSettings?: GameControlSettings;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  offlineSnapshotAvailable?: boolean;
  onEnterOfflineView?: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  lang,
  theme,
  publicSettings = DEFAULT_PUBLIC_PANEL_SETTINGS,
  gameSettings = DEFAULT_GAME_SETTINGS,
  onToggleLang,
  onToggleTheme,
  onSignIn,
  signingIn,
  offlineSnapshotAvailable = false,
  onEnterOfflineView
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const isBn = lang === 'bn';
  const brandName = publicSettings.brandName?.trim() || t.brand;
  const signInAllowed = publicSettings.publicSignInEnabled !== false;

  const rawPrimaryCta = isBn ? publicSettings.heroPrimaryCtaBn : publicSettings.heroPrimaryCtaEn;
  const primaryCtaText = publicSettings.showStarterBonus
    ? rawPrimaryCta
    : rawPrimaryCta.replace(/\s*\([^)]*(?:Bonus|বোনাস)[^)]*\)/gi, '').trim() ||
      (isBn ? 'এখনই শুরু করুন' : 'Get Started');

  const trustBadges = [
    publicSettings.showBkashBadge ? 'bKash Merchant' : null,
    publicSettings.showNagadBadge ? 'Nagad Wallet' : null,
    publicSettings.showRocketBadge ? 'Rocket' : null,
    publicSettings.show2faBadge ? 'TOTP 2FA Verified' : null
  ].filter(Boolean) as string[];

  const showcaseGames = useMemo(() => {
    const allCatalog: {
      id: GameId;
      title: string;
      desc: string;
      meta: string;
      img: string;
    }[] = [
      {
        id: 'ludo_arena',
        title: t.games.ludoArena.name,
        desc: t.games.ludoArena.desc,
        meta: isBn ? GAME_CATALOG.ludo_arena.defaultMetaBn : GAME_CATALOG.ludo_arena.defaultMetaEn,
        img: GAME_CATALOG.ludo_arena.image
      },
      {
        id: 'sholo_guti',
        title: t.games.sholoGuti.name,
        desc: t.games.sholoGuti.desc,
        meta: isBn ? GAME_CATALOG.sholo_guti.defaultMetaBn : GAME_CATALOG.sholo_guti.defaultMetaEn,
        img: GAME_CATALOG.sholo_guti.image
      },
      {
        id: 'carrom_clash',
        title: t.games.carromClash.name,
        desc: t.games.carromClash.desc,
        meta: isBn ? GAME_CATALOG.carrom_clash.defaultMetaBn : GAME_CATALOG.carrom_clash.defaultMetaEn,
        img: GAME_CATALOG.carrom_clash.image
      },
      {
        id: 'snakes_ladders',
        title: t.games.snakesLadders.name,
        desc: t.games.snakesLadders.desc,
        meta: isBn ? GAME_CATALOG.snakes_ladders.defaultMetaBn : GAME_CATALOG.snakes_ladders.defaultMetaEn,
        img: GAME_CATALOG.snakes_ladders.image
      },
      {
        id: 'cards21',
        title: t.games.cards21.name,
        desc: t.games.cards21.desc,
        meta: isBn ? GAME_CATALOG.cards21.defaultMetaBn : GAME_CATALOG.cards21.defaultMetaEn,
        img: GAME_CATALOG.cards21.image
      },
      {
        id: 'treasure_grid',
        title: t.games.treasureGrid.name,
        desc: t.games.treasureGrid.desc,
        meta: isBn ? GAME_CATALOG.treasure_grid.defaultMetaBn : GAME_CATALOG.treasure_grid.defaultMetaEn,
        img: GAME_CATALOG.treasure_grid.image
      },
      {
        id: 'mosaic_2048',
        title: t.games.mosaic2048.name,
        desc: t.games.mosaic2048.desc,
        meta: isBn ? GAME_CATALOG.mosaic_2048.defaultMetaBn : GAME_CATALOG.mosaic_2048.defaultMetaEn,
        img: GAME_CATALOG.mosaic_2048.image
      },
      {
        id: 'memory_flip',
        title: t.games.memoryFlip.name,
        desc: t.games.memoryFlip.desc,
        meta: isBn ? GAME_CATALOG.memory_flip.defaultMetaBn : GAME_CATALOG.memory_flip.defaultMetaEn,
        img: GAME_CATALOG.memory_flip.image
      },
      {
        id: 'dice_duel',
        title: t.games.diceDuel.name,
        desc: t.games.diceDuel.desc,
        meta: isBn ? GAME_CATALOG.dice_duel.defaultMetaBn : GAME_CATALOG.dice_duel.defaultMetaEn,
        img: GAME_CATALOG.dice_duel.image
      },
      {
        id: 'color_reflex',
        title: t.games.colorReflex.name,
        desc: t.games.colorReflex.desc,
        meta: isBn ? GAME_CATALOG.color_reflex.defaultMetaBn : GAME_CATALOG.color_reflex.defaultMetaEn,
        img: GAME_CATALOG.color_reflex.image
      },
      {
        id: 'speed_blitz',
        title: t.games.speedBlitz.name,
        desc: t.games.speedBlitz.desc,
        meta: isBn ? GAME_CATALOG.speed_blitz.defaultMetaBn : GAME_CATALOG.speed_blitz.defaultMetaEn,
        img: GAME_CATALOG.speed_blitz.image
      },
      {
        id: 'rummy',
        title: t.games.rummy.name,
        desc: t.games.rummy.desc,
        meta: isBn ? GAME_CATALOG.rummy.defaultMetaBn : GAME_CATALOG.rummy.defaultMetaEn,
        img: GAME_CATALOG.rummy.image
      },
      {
        id: 'teen_patti',
        title: t.games.teenPatti.name,
        desc: t.games.teenPatti.desc,
        meta: isBn ? GAME_CATALOG.teen_patti.defaultMetaBn : GAME_CATALOG.teen_patti.defaultMetaEn,
        img: GAME_CATALOG.teen_patti.image
      },
      {
        id: 'hazari',
        title: t.games.hazari.name,
        desc: t.games.hazari.desc,
        meta: isBn ? GAME_CATALOG.hazari.defaultMetaBn : GAME_CATALOG.hazari.defaultMetaEn,
        img: GAME_CATALOG.hazari.image
      },
      {
        id: 'twenty_nine',
        title: t.games.twentyNine.name,
        desc: t.games.twentyNine.desc,
        meta: isBn ? GAME_CATALOG.twenty_nine.defaultMetaBn : GAME_CATALOG.twenty_nine.defaultMetaEn,
        img: GAME_CATALOG.twenty_nine.image
      },
      {
        id: 'call_bridge',
        title: t.games.callBridge.name,
        desc: t.games.callBridge.desc,
        meta: isBn ? GAME_CATALOG.call_bridge.defaultMetaBn : GAME_CATALOG.call_bridge.defaultMetaEn,
        img: GAME_CATALOG.call_bridge.image
      },
      {
        id: 'spades_partner',
        title: t.games.spadesPartner.name,
        desc: t.games.spadesPartner.desc,
        meta: isBn ? GAME_CATALOG.spades_partner.defaultMetaBn : GAME_CATALOG.spades_partner.defaultMetaEn,
        img: GAME_CATALOG.spades_partner.image
      },
      {
        id: 'court_piece',
        title: t.games.courtPiece.name,
        desc: t.games.courtPiece.desc,
        meta: isBn ? GAME_CATALOG.court_piece.defaultMetaBn : GAME_CATALOG.court_piece.defaultMetaEn,
        img: GAME_CATALOG.court_piece.image
      },
      {
        id: 'mendicot',
        title: t.games.mendicot.name,
        desc: t.games.mendicot.desc,
        meta: isBn ? GAME_CATALOG.mendicot.defaultMetaBn : GAME_CATALOG.mendicot.defaultMetaEn,
        img: GAME_CATALOG.mendicot.image
      },
      {
        id: 'ring_toss',
        title: t.games.ringToss.name,
        desc: t.games.ringToss.desc,
        meta: isBn ? GAME_CATALOG.ring_toss.defaultMetaBn : GAME_CATALOG.ring_toss.defaultMetaEn,
        img: GAME_CATALOG.ring_toss.image
      },
      {
        id: 'can_knockdown',
        title: t.games.canKnockdown.name,
        desc: t.games.canKnockdown.desc,
        meta: isBn ? GAME_CATALOG.can_knockdown.defaultMetaBn : GAME_CATALOG.can_knockdown.defaultMetaEn,
        img: GAME_CATALOG.can_knockdown.image
      },
      {
        id: 'balloon_dart',
        title: t.games.balloonDart.name,
        desc: t.games.balloonDart.desc,
        meta: isBn ? GAME_CATALOG.balloon_dart.defaultMetaBn : GAME_CATALOG.balloon_dart.defaultMetaEn,
        img: GAME_CATALOG.balloon_dart.image
      },
      {
        id: 'wheel_fortune',
        title: t.games.wheelFortune.name,
        desc: t.games.wheelFortune.desc,
        meta: isBn ? GAME_CATALOG.wheel_fortune.defaultMetaBn : GAME_CATALOG.wheel_fortune.defaultMetaEn,
        img: GAME_CATALOG.wheel_fortune.image
      },
      {
        id: 'cup_shell',
        title: t.games.cupShell.name,
        desc: t.games.cupShell.desc,
        meta: isBn ? GAME_CATALOG.cup_shell.defaultMetaBn : GAME_CATALOG.cup_shell.defaultMetaEn,
        img: GAME_CATALOG.cup_shell.image
      },
      {
        id: 'coin_pusher',
        title: t.games.coinPusher.name,
        desc: t.games.coinPusher.desc,
        meta: isBn ? GAME_CATALOG.coin_pusher.defaultMetaBn : GAME_CATALOG.coin_pusher.defaultMetaEn,
        img: GAME_CATALOG.coin_pusher.image
      },
      {
        id: 'duck_shoot',
        title: t.games.duckShoot.name,
        desc: t.games.duckShoot.desc,
        meta: isBn ? GAME_CATALOG.duck_shoot.defaultMetaBn : GAME_CATALOG.duck_shoot.defaultMetaEn,
        img: GAME_CATALOG.duck_shoot.image
      },
      {
        id: 'hammer_bell',
        title: t.games.hammerBell.name,
        desc: t.games.hammerBell.desc,
        meta: isBn ? GAME_CATALOG.hammer_bell.defaultMetaBn : GAME_CATALOG.hammer_bell.defaultMetaEn,
        img: GAME_CATALOG.hammer_bell.image
      },
      {
        id: 'marble_jar',
        title: t.games.marbleJar.name,
        desc: t.games.marbleJar.desc,
        meta: isBn ? GAME_CATALOG.marble_jar.defaultMetaBn : GAME_CATALOG.marble_jar.defaultMetaEn,
        img: GAME_CATALOG.marble_jar.image
      },
      {
        id: 'claw_grabber',
        title: t.games.clawGrabber.name,
        desc: t.games.clawGrabber.desc,
        meta: isBn ? GAME_CATALOG.claw_grabber.defaultMetaBn : GAME_CATALOG.claw_grabber.defaultMetaEn,
        img: GAME_CATALOG.claw_grabber.image
      },
      {
        id: 'hook_duck',
        title: t.games.hookDuck.name,
        desc: t.games.hookDuck.desc,
        meta: isBn ? GAME_CATALOG.hook_duck.defaultMetaBn : GAME_CATALOG.hook_duck.defaultMetaEn,
        img: GAME_CATALOG.hook_duck.image
      },
      {
        id: 'whack_mole',
        title: t.games.whackMole.name,
        desc: t.games.whackMole.desc,
        meta: isBn ? GAME_CATALOG.whack_mole.defaultMetaBn : GAME_CATALOG.whack_mole.defaultMetaEn,
        img: GAME_CATALOG.whack_mole.image
      }
    ];

    return allCatalog
      .filter((g) => !gameSettings.games[g.id]?.deleted && gameSettings.games[g.id]?.enabled !== false)
      .map((item) => {
        const cfg = gameSettings.games[item.id];
        if (!cfg) return item;
        const customName = isBn ? cfg.customNameBn?.trim() : cfg.customNameEn?.trim();
        const fallbackName = isBn ? cfg.customNameEn?.trim() : cfg.customNameBn?.trim();
        const customDesc = isBn ? cfg.customDescBn?.trim() : cfg.customDescEn?.trim();
        const fallbackDesc = isBn ? cfg.customDescEn?.trim() : cfg.customDescBn?.trim();
        const customMeta = isBn ? cfg.customMetaBn?.trim() : cfg.customMetaEn?.trim();
        const fallbackMeta = isBn ? cfg.customMetaEn?.trim() : cfg.customMetaBn?.trim();
        return {
          ...item,
          title: customName || fallbackName || item.title,
          desc: customDesc || fallbackDesc || item.desc,
          meta: customMeta || fallbackMeta || item.meta,
          img: cfg.customImageUrl?.trim() || item.img
        };
      })
      .sort((a, b) => {
        const aCfg = gameSettings.games[a.id];
        const bCfg = gameSettings.games[b.id];
        const af = aCfg?.featured ? 1 : 0;
        const bf = bCfg?.featured ? 1 : 0;
        if (bf !== af) return bf - af;
        const ao = aCfg?.sortOrder ?? GAME_CATALOG[a.id].defaultSortOrder;
        const bo = bCfg?.sortOrder ?? GAME_CATALOG[b.id].defaultSortOrder;
        return ao - bo;
      });
  }, [gameSettings, isBn, t.games]);

  const bannerMessage = isBn
    ? publicSettings.maintenanceBannerTextBn
    : publicSettings.maintenanceBannerTextEn;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {brandName}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {publicSettings.showGamesSection && (
              <a href="#games" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
                {t.landing.navGames}
              </a>
            )}
            {publicSettings.showTournamentsSection && (
              <a href="#tournaments" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
                {t.landing.navTournaments}
              </a>
            )}
            {publicSettings.showPaymentsSection && (
              <a href="#payments" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
                {t.landing.navPayments}
              </a>
            )}
            {publicSettings.showHelpSection && (
              <a href="#help" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0">
                {t.landing.navHelp}
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onSignIn}
              disabled={signingIn || !signInAllowed}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {signingIn
                ? t.common.loading
                : !signInAllowed
                ? isBn
                  ? 'সাইন-ইন বন্ধ'
                  : 'Sign-In Paused'
                : t.landing.ctaSignIn}
            </button>
          </div>
        </div>
      </header>

      {/* Admin-Controlled Public Announcement / Maintenance Banner */}
      {publicSettings.maintenanceBannerEnabled && bannerMessage && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-center">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{bannerMessage}</span>
          </div>
        </div>
      )}

      <main id="top" className="max-w-7xl mx-auto px-6 py-12 space-y-20">
        {/* Hero Split Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {isBn ? publicSettings.heroKickerBn : publicSettings.heroKickerEn}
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
                {isBn ? publicSettings.heroTitleBn : publicSettings.heroTitleEn}
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                {isBn ? publicSettings.heroSubtitleBn : publicSettings.heroSubtitleEn}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={onSignIn}
                  disabled={signingIn || !isOnline || !signInAllowed}
                  className="px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {!signInAllowed && <Lock className="w-4 h-4" />}
                  {!signInAllowed
                    ? isBn
                      ? 'নতুন সাইন-ইন সাময়িক বন্ধ'
                      : 'Public Sign-In Temporarily Paused'
                    : primaryCtaText}
                  {signInAllowed && <ArrowRight className="w-4 h-4" />}
                </button>
                {publicSettings.showGamesSection && (
                  <a
                    href="#games"
                    className="px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isBn ? publicSettings.heroSecondaryCtaBn : publicSettings.heroSecondaryCtaEn}
                  </a>
                )}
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

            {trustBadges.length > 0 && (
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                {trustBadges.map((badge, idx) => (
                  <React.Fragment key={badge}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{badge}</span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
              {!failedImages.hero ? (
                <img
                  src="/src/assets/images/arena_hero_banner_1795969515989.jpg"
                  alt="KhelaPay competitive esports arena and tournament trophy"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((p) => ({ ...p, hero: true }))}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950 flex items-center justify-center">
                  <Trophy className="w-16 h-16 text-emerald-400/50" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <div className="text-xs font-mono text-emerald-300">
                    {isBn ? publicSettings.heroBannerTagBn : publicSettings.heroBannerTagEn}
                  </div>
                  <div className="text-lg font-display font-semibold">
                    {isBn ? publicSettings.heroBannerTitleBn : publicSettings.heroBannerTitleEn}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Capability Strip */}
        {publicSettings.showCapabilitiesStrip && (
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
                  ? 'রয়্যাল লুডু, ১৬ গুটি, ক্যারম ক্ল্যাশ, সাপ ও মই, কার্ড ২১, ২০২৪ এবং আরও জনপ্রিয় স্কিল গেম।'
                  : 'Royal Ludo, Sholo Guti, Carrom Clash, Snakes & Ladders, Cards 21, 2048 & more.'}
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
        )}

        {/* Games Showcase */}
        {publicSettings.showGamesSection && (
          <section id="games" className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {isBn ? publicSettings.gamesTitleBn : publicSettings.gamesTitleEn}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {isBn ? publicSettings.gamesSubtitleBn : publicSettings.gamesSubtitleEn}
              </p>
            </div>

            {gameSettings.globalMaintenance && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm text-amber-800 dark:text-amber-300 flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t.games.globalMaintenanceNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcaseGames.map((g) => {
                const cfg = gameSettings.games[g.id];
                const inMaint = gameSettings.globalMaintenance || cfg?.maintenance;
                return (
                  <div
                    key={g.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-slate-800 overflow-hidden relative">
                      {!failedImages[g.id] ? (
                        <img
                          src={g.img}
                          alt={g.title}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedImages((p) => ({ ...p, [g.id]: true }))}
                          className={`w-full h-full object-cover ${inMaint ? 'opacity-50 grayscale' : ''}`}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
                          <Gamepad2 className="w-10 h-10 text-emerald-400/70" />
                        </div>
                      )}
                    </div>
                    <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {g.meta}
                          {cfg?.featured && (isBn ? ' · জনপ্রিয়' : ' · Featured')}
                        </div>
                        <h3 className="font-display text-lg font-semibold">{g.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{g.desc}</p>
                      </div>
                      <button
                        onClick={onSignIn}
                        disabled={!signInAllowed || inMaint || signingIn}
                        className="mt-3 w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-emerald-600 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {inMaint
                          ? isBn
                            ? 'মেইনটেন্যান্সে আছে'
                            : 'Under Maintenance'
                          : !signInAllowed
                          ? isBn
                            ? 'সাইন-ইন বন্ধ'
                            : 'Sign-In Paused'
                          : t.common.playNow}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tournaments & Payments Split */}
        {(publicSettings.showTournamentsSection || publicSettings.showPaymentsSection || publicSettings.showHelpSection) && (
          <section id="tournaments" className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {publicSettings.showTournamentsSection && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4">
                <h2 className="font-display text-2xl font-bold">{t.tournaments.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t.tournaments.subtitle}
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {(publicSettings.tournamentHighlights || []).map((item, idx) => (
                    <div key={idx} className="py-3 flex items-center justify-between gap-4">
                      <span>{isBn ? item.titleBn : item.titleEn}</span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                        {item.poolText}
                      </span>
                    </div>
                  ))}
                  {(!publicSettings.tournamentHighlights || publicSettings.tournamentHighlights.length === 0) && (
                    <div className="py-4 text-xs text-slate-500">
                      {isBn ? 'শীঘ্রই নতুন টুর্নামেন্ট আসছে।' : 'New tournament cups launching soon.'}
                    </div>
                  )}
                </div>
              </div>
            )}

            {(publicSettings.showPaymentsSection || publicSettings.showHelpSection) && (
              <div
                id="payments"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-4"
              >
                {publicSettings.showPaymentsSection && (
                  <>
                    <h2 className="font-display text-2xl font-bold">
                      {isBn ? publicSettings.paymentsTitleBn : publicSettings.paymentsTitleEn}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isBn ? publicSettings.paymentsSubtitleBn : publicSettings.paymentsSubtitleEn}
                    </p>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      {publicSettings.showBkashBadge && (
                        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                          <div className="font-display font-bold text-[#E2136E] text-lg">bKash</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {lang === 'bn' ? 'TrxID ভেরিফায়েড ডিপোজিট ও দ্রুত ক্যাশআউট' : 'TrxID verified deposit & fast payout'}
                          </div>
                        </div>
                      )}
                      {publicSettings.showNagadBadge && (
                        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                          <div className="font-display font-bold text-[#F6921E] text-lg">Nagad</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {lang === 'bn' ? 'ইনস্ট্যান্ট এজেন্ট ও মার্চেন্ট সাপোর্ট' : 'Instant merchant & wallet payout'}
                          </div>
                        </div>
                      )}
                      {publicSettings.showRocketBadge && (
                        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
                          <div className="font-display font-bold text-purple-600 dark:text-purple-400 text-lg">Rocket</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {lang === 'bn' ? 'মোবাইল ব্যাংকিং ডিপোজিট ও ক্যাশআউট' : 'DBBL mobile wallet deposit & payout'}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
                {publicSettings.showHelpSection && (
                  <div id="help" className="pt-3 text-sm text-slate-600 dark:text-slate-400">
                    {isBn ? publicSettings.helpSubtitleBn : publicSettings.helpSubtitleEn}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {publicSettings.showFooter && (
        <footer className="border-t border-slate-200 dark:border-slate-800 mt-12">
          <div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} {brandName}</span>
            <span>{isBn ? publicSettings.footerNoteBn : publicSettings.footerNoteEn}</span>
          </div>
        </footer>
      )}
    </div>
  );
};
