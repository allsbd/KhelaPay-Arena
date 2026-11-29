import { Language } from '../types';

export const translations = {
  bn: {
    brand: 'KhelaPay Arena',
    nav: {
      dashboard: 'ড্যাশবোর্ড',
      games: 'গেমস জোন',
      tournaments: 'টুর্নামেন্ট',
      wallet: 'ওয়ালেট ও পেমেন্ট',
      transactions: 'লেনদেন ও আয়',
      profile: 'প্রোফাইল ও ২এফএ',
      support: 'সাপোর্ট ও হেল্প',
      admin: 'অ্যাডমিন প্যানেল',
      signOut: 'লগআউট'
    },
    landing: {
      navGames: 'গেমস',
      navTournaments: 'টুর্নামেন্ট',
      navPayments: 'বিকাশ ও নগদ',
      navHelp: 'হেল্প',
      ctaSignIn: 'গুগল দিয়ে শুরু করুন',
      heroKicker: 'দক্ষতা-ভিত্তিক গেমিং ও টুর্নামেন্ট প্ল্যাটফর্ম',
      heroTitle: 'দক্ষতার সাথে খেলুন, বিকাশ ও নগদে দ্রুত পেমেন্ট নিন',
      heroSubtitle:
        'প্রফেশনাল স্কিল গেমস, লাইভ টুর্নামেন্ট, স্বচ্ছ ট্রানজ্যাকশন লেজার, টু-ফ্যাক্টর সিকিউরিটি এবং ২৪/৭ ইন-অ্যাপ সাপোর্ট—সবকিছু এক প্ল্যাটফর্মে।',
      heroPrimaryCta: 'এখনই অ্যাকাউন্ট খুলুন (৳১০০ বোনাস)',
      heroSecondaryCta: 'লাইভ গেমস দেখুন',
      statPayoutSpeed: 'দ্রুত উইথড্রয়াল যাচাই',
      statGateways: 'বিকাশ, নগদ, রকেট ও ব্যাংক',
      statSecurity: 'TOTP ২এফএ ও স্বচ্ছ লগ',
      statGames: '৭টি প্রো স্কিল গেম ও টুর্নামেন্ট',
      gamesTitle: 'প্রফেশনাল গেমস ও টুর্নামেন্ট',
      gamesSubtitle: 'প্রতিটি রাউন্ডের ফলাফল এবং পেআউট তাৎক্ষণিকভাবে আপনার ওয়ালেট ও স্বচ্ছ লেজারে সংরক্ষিত হয়।',
      paymentsTitle: 'নিরাপদ পেমেন্ট ও রিয়েল-টাইম সুরক্ষা',
      paymentsSubtitle: 'বিকাশ ও নগদ মার্চেন্ট ভেরিফিকেশন, ট্রানজ্যাকশন আইডি ট্র্যাকিং এবং ২এফএ সুরক্ষা।',
      helpTitle: 'সাহায্য ও সাপোর্ট',
      helpSubtitle: 'যেকোনো ডিপোজিট, উইথড্রয়াল বা টুর্নামেন্ট প্রশ্নে ইন-অ্যাপ লাইভ চ্যাট সাপোর্ট ব্যবহার করুন।'
    },
    common: {
      bdt: '৳',
      save: 'সংরক্ষণ করুন',
      cancel: 'বাতিল',
      confirm: 'নিশ্চিত করুন',
      loading: 'লোড হচ্ছে...',
      search: 'খুঁজুন...',
      all: 'সবগুলো',
      active: 'সক্রিয়',
      blocked: 'ব্লকড',
      pending: 'অপেক্ষমান',
      approved: 'অনুমোদিত',
      rejected: 'প্রত্যাখ্যাত',
      completed: 'সম্পন্ন',
      depositBtn: 'ডিপোজিট করুন',
      withdrawBtn: 'উইথড্র করুন',
      playNow: 'এখনই খেলুন',
      freePractice: 'ফ্রি প্র্যাকটিস',
      exportCsv: 'CSV ডাউনলোড',
      close: 'বন্ধ করুন',
      copy: 'কপি',
      copied: 'কপি হয়েছে',
      submit: 'জমা দিন',
      back: 'ফিরে যান',
      soundOn: 'সাউন্ড চালু',
      soundOff: 'সাউন্ড বন্ধ',
      blockedNotice: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে ব্লক করা হয়েছে। সাপোর্টে যোগাযোগ করুন।'
    },
    dashboard: {
      welcome: 'স্বাগতম',
      availableBalance: 'ব্যবহারযোগ্য ব্যালেন্স',
      lockedBalance: 'প্রসেসিং উইথড্রয়াল',
      totalWon: 'মোট গেম ও টুর্নামেন্ট আয়',
      gamesPlayed: 'মোট খেলা ম্যাচ',
      earningsTitle: 'আয়ের উৎস বিশ্লেষণ',
      earningsGame: 'গেম জয়',
      earningsTournament: 'টুর্নামেন্ট পুরস্কার',
      earningsBonus: 'বোনাস ও রিফান্ড',
      earningsDeposit: 'মোট ডিপোজিট',
      quickPlayTitle: 'দ্রুত গেম শুরু করুন',
      recentLedgerTitle: 'সাম্প্রতিক স্বচ্ছ লেনদেন',
      liveTournamentsTitle: 'চলমান টুর্নামেন্ট',
      viewAll: 'সব দেখুন'
    },
    games: {
      title: 'স্কিল গেমস অ্যারেনা',
      subtitle: 'বাজি বা ফ্রি প্র্যাকটিস মোড নির্বাচন করে আপনার দক্ষতা অনুযায়ী পুরস্কার জিতুন।',
      selectStake: 'এন্ট্রি ফি / স্টেক নির্বাচন করুন',
      practiceMode: 'ফ্রি প্র্যাকটিস (৳০)',
      insufficientBalance: 'পর্যাপ্ত ব্যালেন্স নেই। অনুগ্রহ করে ডিপোজিট করুন।',
      tournamentBadge: 'টুর্নামেন্ট মোড সক্রিয়',
      exitTournament: 'টুর্নামেন্ট মোড বন্ধ করুন',
      cards21: {
        name: 'রয়্যাল ২১ কার্ড ডুয়েল',
        desc: 'ডিলারের বিরুদ্ধে কৌশলগত ২১ পয়েন্টের কার্ড গেম। জিতলে ২x এবং ন্যাচারাল ২১-এ ২.৫x পেআউট।'
      },
      treasureGrid: {
        name: 'এমারেল্ড ভল্ট গ্রিড',
        desc: '৫x৫ গ্রিড থেকে বিপদ এড়িয়ে এমারেল্ড খুঁজুন। প্রতি পদক্ষেপে মাল্টিপ্লায়ার বাড়বে ও ক্যাশআউট করতে পারবেন।'
      },
      mosaic2048: {
        name: 'টাইল ২০৪৮ ক্ল্যাশ',
        desc: 'টাইল মিলিয়ে স্কোর বাড়ান। ৫১২+ স্কোরে ১.২x, ১২০০+ স্কোরে ১.৬x এবং ২৫০০+ স্কোরে ২.২x পুরস্কার।'
      },
      speedBlitz: {
        name: 'স্পিড ম্যাথ ও লজিক ব্লিটজ',
        desc: '৩০ সেকেন্ডে দ্রুত সঠিক উত্তর দিয়ে স্ট্রিক মাল্টিপ্লায়ার জিতুন। ৬০০+ স্কোরে ১.৮x এবং ১০০০+ এ ২.৫x।'
      },
      memoryFlip: {
        name: 'প্যাটার্ন মেমোরি ম্যাট্রিক্স',
        desc: '৪x৪ বোর্ডের সবগুলো জোড়া দ্রুত মেলাতে পারলে ২.২x পর্যন্ত পুরস্কার। কম চালে বেশি স্কোর গড়ুন।'
      },
      diceDuel: {
        name: 'ট্যাকটিক্যাল ডাইস ডুয়েল',
        desc: 'দুটি ছক্কার যোগফল অনুমান করুন—নিম্ন (২-৬), লাকি ৭ (৩.৫x), উচ্চ (৮-১২) বা জোড়/বিজোড় কৌশল বেছে নিন।'
      },
      colorReflex: {
        name: 'ক্রোমা রিফ্লেক্স স্প্রিন্ট',
        desc: '২৫ সেকেন্ডে লেখার রঙ (কালার ইঙ্ক) চিহ্নিত করুন। স্ট্রিক ধরে রেখে ৫৫০+ এ ১.৭x ও ৯০০+ এ ২.৪x জিতুন।'
      },
      maintenanceNotice: 'এই গেমটি বর্তমানে অ্যাডমিন কর্তৃক মেইনটেন্যান্সে রয়েছে।',
      practiceOnlyNotice: 'অ্যাডমিন সেটিংস অনুযায়ী এই গেমে এখন শুধুমাত্র ফ্রি প্র্যাকটিস মোড চালু আছে।',
      globalMaintenanceNotice: 'প্ল্যাটফর্মের গেমিং মোড সাময়িকভাবে অ্যাডমিন কর্তৃক সীমিত করা হয়েছে।'
    },
    tournaments: {
      title: 'প্রফেশনাল টুর্নামেন্ট',
      subtitle: 'এন্ট্রি ফি দিয়ে টুর্নামেন্টে যোগ দিন, সর্বোচ্চ স্কোর গড়ে লিডারবোর্ডে শীর্ষে থাকুন।',
      entryFee: 'এন্ট্রি ফি',
      prizePool: 'প্রাইজ পুল',
      participants: 'অংশগ্রহণকারী',
      joinNow: 'যোগ দিন',
      joinedPlay: 'ম্যাচ খেলুন',
      leaderboard: 'লিডারবোর্ড',
      rules: 'টুর্নামেন্ট নিয়মাবলি',
      statusUpcoming: 'আসন্ন',
      statusLive: 'চলমান',
      statusCompleted: 'সমাপ্ত',
      statusCancelled: 'বাতিল',
      noTournaments: 'এই মুহূর্তে কোনো টুর্নামেন্ট পাওয়া যায়নি।'
    },
    wallet: {
      title: 'ওয়ালেট ও পেমেন্ট গেটওয়ে',
      subtitle: 'বিকাশ, নগদ, রকেট ও ব্যাংক/কার্ডের মাধ্যমে নিরাপদ ডিপোজিট এবং দ্রুত উইথড্রয়াল।',
      depositTab: 'ডিপোজিট করুন',
      withdrawTab: 'দ্রুত উইথড্রয়াল',
      selectGateway: 'পেমেন্ট মাধ্যম নির্বাচন করুন',
      merchantInstruction: 'নিচের নম্বরটিতে "Send Money / Cash In" করে ট্রানজ্যাকশন আইডি (TrxID) নিচে দিন:',
      amountLabel: 'পরিমাণ (৳)',
      senderNumber: 'আপনার প্রেরক নম্বর',
      trxIdLabel: 'ট্রানজ্যাকশন আইডি (TrxID)',
      submitDeposit: 'ডিপোজিট রিকোয়েস্ট পাঠান',
      receiveNumber: 'টাকা গ্রহণের নম্বর',
      twoFactorPrompt: 'নিরাপত্তার জন্য আপনার ৬-ডিজিটের ২এফএ (2FA) কোড দিন',
      submitWithdraw: 'দ্রুত উইথড্রয়াল অনুরোধ করুন',
      gatewayBkash: 'বিকাশ (bKash)',
      gatewayNagad: 'নগদ (Nagad)',
      gatewayRocket: 'রকেট (Rocket)',
      gatewayCard: 'ব্যাংক / কার্ড'
    },
    transactions: {
      title: 'স্বচ্ছ লেনদেন লগ ও আয়ের হিস্ট্রি',
      subtitle: 'প্রতিটি ডিপোজিট, উইথড্রয়াল, গেম এন্ট্রি এবং পুরস্কারের পূর্ণাঙ্গ ও অপরিবর্তনীয় রেকর্ড।',
      colTime: 'সময়',
      colType: 'ধরন',
      colGateway: 'মাধ্যম ও রেফারেন্স',
      colAmount: 'পরিমাণ',
      colBalance: 'ব্যালেন্স পরিবর্তন',
      colStatus: 'অবস্থা',
      receiptTitle: 'লেনদেনের বিস্তারিত রসিদ'
    },
    profile: {
      title: 'প্রোফাইল ম্যানেজমেন্ট ও ২এফএ নিরাপত্তা',
      subtitle: 'আপনার অ্যাকাউন্টের তথ্য, পেমেন্ট নম্বর, ভাষা, থিম এবং টু-ফ্যাক্টর অথেনটিকেশন নিয়ন্ত্রণ করুন।',
      avatarLabel: 'অবতার নির্বাচন করুন',
      displayName: 'পূর্ণ নাম',
      username: 'গেমার ইউজারনেম',
      bio: 'বায়ো / পরিচিতি',
      languageLabel: 'অ্যাপের ভাষা',
      themeLabel: 'ইন্টারফেস থিম',
      paymentAccounts: 'সংযুক্ত পেমেন্ট নম্বরসমূহ',
      securityTitle: 'টু-ফ্যাক্টর অথেনটিকেশন (2FA)',
      securityDesc: 'প্রতিটি উইথড্রয়ালের সময় অতিরিক্ত নিরাপত্তার জন্য Authenticator অ্যাপ (Google Authenticator / Authy) যুক্ত করুন।',
      enable2fa: '২এফএ চালু করুন',
      disable2fa: '২এফএ বন্ধ করুন',
      verify2faBtn: 'কোড যাচাই করে সক্রিয় করুন',
      backupCodesTitle: 'ব্যাকআপ রিকভারি কোডসমূহ (নিরাপদ স্থানে রাখুন)'
    },
    support: {
      title: 'ইন-অ্যাপ লাইভ চ্যাট ও হেল্প সেন্টার',
      subtitle: 'সাধারণ প্রশ্নোত্তর দেখুন অথবা সরাসরি সাপোর্ট টিমের সাথে রিয়েল-টাইমে চ্যাট করুন।',
      faqTitle: 'সচরাচর জিজ্ঞাসিত প্রশ্ন (Help Center)',
      newTicket: 'নতুন সাপোর্ট চ্যাট শুরু করুন',
      subject: 'বিষয়',
      category: 'বিভাগ',
      messagePlaceholder: 'আপনার সমস্যা বা প্রশ্ন লিখুন...',
      sendMessage: 'পাঠান',
      noTickets: 'এখনো কোনো সাপোর্ট টিকেট নেই।'
    },
    admin: {
      title: 'অ্যাডমিন কন্ট্রোল ও মনিটরিং প্যানেল',
      subtitle: 'মাল্টি-লেভেল পারমিশনসহ রিয়েল-টাইম অ্যানালিটিক্স, পেমেন্ট যাচাই, ইউজার কন্ট্রোল ও অডিট লগ।',
      tabs: {
        analytics: 'রিয়েল-টাইম অ্যানালিটিক্স',
        payments: 'পেমেন্ট যাচাই',
        users: 'ইউজার ও অ্যাক্টিভিটি',
        tournaments: 'টুর্নামেন্ট ম্যানেজার',
        games: 'গেম কন্ট্রোল',
        notifications: 'নোটিফিকেশন পাঠান',
        support: 'সাপোর্ট চ্যাট',
        roles: 'রোল ও পারমিশন',
        settings: 'গেটওয়ে সেটিংস'
      }
    }
  },
  en: {
    brand: 'KhelaPay Arena',
    nav: {
      dashboard: 'Dashboard',
      games: 'Games Zone',
      tournaments: 'Tournaments',
      wallet: 'Wallet & Pay',
      transactions: 'Ledger & Earnings',
      profile: 'Profile & 2FA',
      support: 'Support & Help',
      admin: 'Admin Console',
      signOut: 'Sign Out'
    },
    landing: {
      navGames: 'Games',
      navTournaments: 'Tournaments',
      navPayments: 'bKash & Nagad',
      navHelp: 'Help',
      ctaSignIn: 'Sign In with Google',
      heroKicker: 'Skill-Based Gaming & Tournament Platform',
      heroTitle: 'Play with Skill, Cash Out Fast via bKash & Nagad',
      heroSubtitle:
        'Competitive browser games, structured tournaments, transparent transaction logs, TOTP two-factor security, and real-time in-app support.',
      heroPrimaryCta: 'Get Started (৳100 Starter Bonus)',
      heroSecondaryCta: 'Explore Games',
      statPayoutSpeed: 'Fast Withdrawal Verification',
      statGateways: 'bKash, Nagad, Rocket & Card',
      statSecurity: 'TOTP 2FA & Transparent Ledger',
      statGames: '7 Skill Games & Live Cups',
      gamesTitle: 'Competitive Games & Tournaments',
      gamesSubtitle: 'Every match result and payout is recorded immediately in your wallet and transparent ledger.',
      paymentsTitle: 'Verified Gateways & Multi-Layer Security',
      paymentsSubtitle: 'Merchant TrxID verification for bKash and Nagad paired with TOTP two-factor protection.',
      helpTitle: 'Help Center & Live Support',
      helpSubtitle: 'Reach our support team inside the app anytime for payment verification or tournament assistance.'
    },
    common: {
      bdt: '৳',
      save: 'Save Changes',
      cancel: 'Cancel',
      confirm: 'Confirm',
      loading: 'Loading...',
      search: 'Search...',
      all: 'All',
      active: 'Active',
      blocked: 'Blocked',
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected',
      completed: 'Completed',
      depositBtn: 'Deposit Funds',
      withdrawBtn: 'Withdraw',
      playNow: 'Play Now',
      freePractice: 'Free Practice',
      exportCsv: 'Export CSV',
      close: 'Close',
      copy: 'Copy',
      copied: 'Copied',
      submit: 'Submit',
      back: 'Back',
      soundOn: 'Sound On',
      soundOff: 'Sound Off',
      blockedNotice: 'Your account is currently blocked. Please contact Support.'
    },
    dashboard: {
      welcome: 'Welcome back',
      availableBalance: 'Available Balance',
      lockedBalance: 'Pending Withdrawals',
      totalWon: 'Total Game & Cup Earnings',
      gamesPlayed: 'Matches Played',
      earningsTitle: 'Earnings Source Breakdown',
      earningsGame: 'Game Winnings',
      earningsTournament: 'Tournament Prizes',
      earningsBonus: 'Bonuses & Refunds',
      earningsDeposit: 'Total Deposited',
      quickPlayTitle: 'Quick-Launch Games',
      recentLedgerTitle: 'Recent Transparent Ledger',
      liveTournamentsTitle: 'Active Tournaments',
      viewAll: 'View All'
    },
    games: {
      title: 'Skill Games Arena',
      subtitle: 'Choose a stake or free practice mode and earn instant multipliers based on your performance.',
      selectStake: 'Select Entry Stake',
      practiceMode: 'Free Practice (৳0)',
      insufficientBalance: 'Insufficient available balance. Please deposit funds.',
      tournamentBadge: 'Tournament Mode Active',
      exitTournament: 'Exit Tournament Mode',
      cards21: {
        name: 'Royal 21 Card Duel',
        desc: 'Strategic 21 card table against the dealer. Earn 2.0x on win and 2.5x on natural 21.'
      },
      treasureGrid: {
        name: 'Emerald Vault Grid',
        desc: 'Uncover emerald crystals across a 5x5 tactical grid. Cash out anytime before hitting a hazard.'
      },
      mosaic2048: {
        name: 'Tile 2048 Clash',
        desc: 'Merge numbered ceramic tiles strategically. Score 512+ for 1.2x, 1200+ for 1.6x, 2500+ for 2.2x.'
      },
      speedBlitz: {
        name: 'Speed Math & Logic Blitz',
        desc: 'Solve rapid arithmetic challenges in 30 seconds. Score 600+ for 1.8x and 1000+ for 2.5x.'
      },
      memoryFlip: {
        name: 'Pattern Memory Matrix',
        desc: 'Match all 8 geometric tile pairs on the 4x4 grid with minimal moves for up to 2.2x payout.'
      },
      diceDuel: {
        name: 'Tactical Dice Duel',
        desc: 'Pick a target zone on twin dice—Low (2–6), Lucky 7 (3.5x), High (8–12), or Parity—and roll for instant payouts.'
      },
      colorReflex: {
        name: 'Chroma Reflex Sprint',
        desc: 'Identify the true ink color under Stroop interference in 25 seconds. Score 550+ for 1.7x or 900+ for 2.4x.'
      },
      maintenanceNotice: 'This game is currently under maintenance by an administrator.',
      practiceOnlyNotice: 'Admin policy restricts this game to Free Practice mode right now.',
      globalMaintenanceNotice: 'Live stake gaming is temporarily paused by platform administration.'
    },
    tournaments: {
      title: 'Competitive Tournaments',
      subtitle: 'Enter scheduled tournaments, submit your highest score, and win top leaderboard prize shares.',
      entryFee: 'Entry Fee',
      prizePool: 'Prize Pool',
      participants: 'Participants',
      joinNow: 'Join Tournament',
      joinedPlay: 'Play Match',
      leaderboard: 'Leaderboard',
      rules: 'Tournament Rules',
      statusUpcoming: 'Upcoming',
      statusLive: 'Live',
      statusCompleted: 'Completed',
      statusCancelled: 'Cancelled',
      noTournaments: 'No tournaments match this filter.'
    },
    wallet: {
      title: 'Wallet & Payment Gateways',
      subtitle: 'Deposit and request fast withdrawals via bKash, Nagad, Rocket, or Bank/Card.',
      depositTab: 'Deposit',
      withdrawTab: 'Fast Withdraw',
      selectGateway: 'Select Payment Gateway',
      merchantInstruction: 'Send Money / Cash In to the verified number below and enter your TrxID:',
      amountLabel: 'Amount (BDT ৳)',
      senderNumber: 'Your Sender Number',
      trxIdLabel: 'Transaction ID (TrxID)',
      submitDeposit: 'Submit Deposit Request',
      receiveNumber: 'Receiving Wallet Number',
      twoFactorPrompt: 'Enter your 6-digit 2FA Authenticator code',
      submitWithdraw: 'Request Fast Withdrawal',
      gatewayBkash: 'bKash',
      gatewayNagad: 'Nagad',
      gatewayRocket: 'Rocket',
      gatewayCard: 'Bank / Card'
    },
    transactions: {
      title: 'Transparent Transaction Log & Earnings',
      subtitle: 'Immutable ledger of every deposit, withdrawal, game stake, and prize credit.',
      colTime: 'Time',
      colType: 'Type',
      colGateway: 'Gateway & Ref',
      colAmount: 'Amount',
      colBalance: 'Balance Delta',
      colStatus: 'Status',
      receiptTitle: 'Transaction Receipt Details'
    },
    profile: {
      title: 'Profile Management & 2FA Security',
      subtitle: 'Customize your profile, bound payout numbers, language, theme, and two-factor authentication.',
      avatarLabel: 'Choose Avatar',
      displayName: 'Display Name',
      username: 'Gamer Username',
      bio: 'Player Bio',
      languageLabel: 'Interface Language',
      themeLabel: 'Appearance Theme',
      paymentAccounts: 'Bound Payout Accounts',
      securityTitle: 'Two-Factor Authentication (2FA)',
      securityDesc: 'Protect withdrawals and account settings with an RFC-6238 Authenticator app (Google Authenticator / Authy).',
      enable2fa: 'Set Up 2FA',
      disable2fa: 'Disable 2FA',
      verify2faBtn: 'Verify & Activate 2FA',
      backupCodesTitle: 'Backup Recovery Codes (Save Offline)'
    },
    support: {
      title: 'In-App Live Support & Help Center',
      subtitle: 'Browse help articles or open a real-time support conversation with our staff.',
      faqTitle: 'Frequently Asked Questions',
      newTicket: 'Start Support Chat',
      subject: 'Subject',
      category: 'Category',
      messagePlaceholder: 'Write your message...',
      sendMessage: 'Send',
      noTickets: 'No support tickets yet.'
    },
    admin: {
      title: 'Admin Console & Activity Monitoring',
      subtitle: 'Multi-level RBAC control center for analytics, payment verification, user management, and audit logs.',
      tabs: {
        analytics: 'Real-Time Analytics',
        payments: 'Payment Queue',
        users: 'Users & Activity',
        tournaments: 'Tournaments',
        games: 'Game Controls',
        notifications: 'Send Alerts',
        support: 'Support Queue',
        roles: 'Roles & Permissions',
        settings: 'Gateway Config'
      }
    }
  }
};

export function useT(lang: Language) {
  return translations[lang];
}
