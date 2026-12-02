import { Language } from '../types';

export const translations = {
  bn: {
    brand: 'KhelaPay Arena',
    nav: {
      dashboard: 'ড্যাশবোর্ড',
      dailyAccount: 'দৈনিক অ্যাকাউন্ট',
      games: 'গেমস জোন',
      tournaments: 'টুর্নামেন্ট',
      wallet: 'ওয়ালেট ও পেমেন্ট',
      transactions: 'লেনদেন ও আয়',
      referral: 'রেফার ও আয়',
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
      adminLogin: 'অ্যাডমিন পোর্টাল',
      adminLoginTitle: 'অ্যাডমিন লগইন পোর্টাল',
      adminLoginSubtitle: 'শুধুমাত্র অনুমোদিত সিস্টেম অ্যাডমিনিস্ট্রেটরদের জন্য',
      heroKicker: 'দক্ষতা-ভিত্তিক গেমিং ও টুর্নামেন্ট প্ল্যাটফর্ম',
      heroTitle: 'দক্ষতার সাথে খেলুন, বিকাশ ও নগদে দ্রুত পেমেন্ট নিন',
      heroSubtitle:
        'প্রফেশনাল স্কিল গেমস, লাইভ টুর্নামেন্ট, স্বচ্ছ ট্রানজ্যাকশন লেজার, টু-ফ্যাক্টর সিকিউরিটি এবং ২৪/৭ ইন-অ্যাপ সাপোর্ট—সবকিছু এক প্ল্যাটফর্মে।',
      heroPrimaryCta: 'এখনই অ্যাকাউন্ট খুলুন (৳১০০ বোনাস)',
      heroSecondaryCta: 'লাইভ গেমস দেখুন',
      statPayoutSpeed: 'দ্রুত উইথড্রয়াল যাচাই',
      statGateways: 'বিকাশ, নগদ, রকেট ও ব্যাংক',
      statSecurity: 'TOTP ২এফএ ও স্বচ্ছ লগ',
      statGames: '১৬টি প্রো স্কিল ও কার্ড গেম',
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
      winStreak: 'উইন স্ট্রিক',
      winStreakMilestone: '🔥 ৩+ উইন স্ট্রিক মাইলফলক অর্জন!',
      earningsTitle: 'আয়ের উৎস বিশ্লেষণ',
      earningsGame: 'গেম জয়',
      earningsTournament: 'টুর্নামেন্ট পুরস্কার',
      earningsBonus: 'বোনাস ও রিফান্ড',
      earningsDeposit: 'মোট ডিপোজিট',
      quickPlayTitle: 'দ্রুত গেম শুরু করুন',
      recentLedgerTitle: 'সাম্প্রতিক স্বচ্ছ লেনদেন',
      liveTournamentsTitle: 'চলমান টুর্নামেন্ট',
      viewAll: 'সব দেখুন',
      dailyCheckIn: {
        title: 'দৈনিক চেক-ইন বোনাস',
        subtitle: 'প্রতি ২৪ ঘণ্টায় একবার বোনাস সংগ্রহ করুন—টানা চেক-ইনে বোনাস বাড়বে।',
        streakLabel: 'বর্তমান স্ট্রিক',
        daysUnit: 'দিন',
        dayLabel: 'দিন',
        claimBtn: 'বোনাস নিন',
        claiming: 'সংগ্রহ হচ্ছে...',
        claimedLabel: 'আজকের বোনাস সংগৃহীত',
        nextIn: 'পরবর্তী চেক-ইন',
        readyNow: 'এখনই সংগ্রহযোগ্য',
        offlineNote: 'বোনাস নিতে ইন্টারনেট সংযোগ প্রয়োজন।'
      }
    },
    games: {
      title: 'স্কিল গেমস অ্যারেনা',
      subtitle: 'বাজি বা ফ্রি প্র্যাকটিস মোড নির্বাচন করে আপনার দক্ষতা অনুযায়ী পুরস্কার জিতুন।',
      selectStake: 'এন্ট্রি ফি / স্টেক নির্বাচন করুন',
      practiceMode: 'ফ্রি প্র্যাকটিস (৳০)',
      insufficientBalance: 'পর্যাপ্ত ব্যালেন্স নেই। অনুগ্রহ করে ডিপোজিট করুন।',
      tournamentBadge: 'টুর্নামেন্ট মোড সক্রিয়',
      exitTournament: 'টুর্নামেন্ট মোড বন্ধ করুন',
      tutorialToggle: 'কিভাবে খেলবেন',
      tutorialHide: 'টিউটোরিয়াল লুকান',
      tutorialHeading: 'ধাপে ধাপে খেলার নিয়ম',
      tutorialTipLabel: 'টিপস',
      watchReel: 'স্ক্রিন ভিডিও রিলস দেখুন',
      reelLabel: 'রিলস ভিডিও',
      reelSubtitle: 'স্ক্রিন ভিডিও টিউটোরিয়াল',
      reelPlay: 'চালু',
      reelPause: 'বিরতি',
      reelReplay: 'আবার দেখুন',
      reelPrevGame: 'আগের গেম',
      reelNextGame: 'পরের গেম',
      reelStepLabel: 'ধাপ',
      voiceOn: 'ভয়েস চালু',
      voiceOff: 'ভয়েস বন্ধ',
      voiceNarrating: 'ভয়েস গাইড',
      cards21: {
        name: 'রয়্যাল ২১ কার্ড ডুয়েল',
        desc: 'ক্যাসিনো টেবিলে ডিলারের বিরুদ্ধে ২১ পয়েন্টের কার্ড লড়াই। জিতলে ২x এবং ন্যাচারাল ২১-এ ২.৫x পেআউট।',
        tutorial: {
          steps: [
            'টেবিলে প্রবেশ করলেই স্বয়ংক্রিয়ভাবে আপনি ও ডিলার ২টি করে কার্ড পেয়ে যাবেন।',
            'হাতের মোট পয়েন্ট ২১-এর কাছাকাছি রাখতে "Hit" দিয়ে নতুন কার্ড নিন অথবা "Stand" চেপে থামুন।',
            'Ace (A) ১ বা ১১ পয়েন্ট, J/Q/K ১০ পয়েন্ট এবং ২–১০ স্বাভাবিক মান; ২১ অতিক্রম করলেই বাস্ট হয়ে রাউন্ড হারবেন।',
            'ডিলার অন্তত ১৭ পয়েন্ট পর্যন্ত কার্ড টানবে—ডিলারের চেয়ে বেশি পয়েন্ট পেলে ২x এবং ন্যাচারাল ২১ পেলে ২.৫x পেআউট পাবেন।'
          ],
          tip: 'প্রথম ২ কার্ডেই ২১ হলে ২.৫x ন্যাচারাল বোনাস পাবেন; ডিলারের খোলা কার্ড ছোট (৪–৬) হলে ১৭+ এ স্ট্যান্ড করা নিরাপদ।'
        }
      },
      treasureGrid: {
        name: 'এমারেল্ড ভল্ট গ্রিড',
        desc: '৫x৫ গ্রিড থেকে মাইন এড়িয়ে এমারেল্ড ক্রিস্টাল খুঁজুন। প্রতি ক্লিকে মাল্টিপ্লায়ার বাড়ে ও যেকোনো সময় ক্যাশআউট করুন।',
        tutorial: {
          steps: [
            'উপরে হ্যাজার্ড কাউন্ট (৩, ৪ বা ৬ মাইন) বেছে নিন এবং সরাসরি গ্রিডের যেকোনো টাইল ক্লিক করে খেলা শুরু করুন।',
            'প্রতিটি নিরাপদ এমারেল্ড ক্রিস্টালে মাল্টিপ্লায়ার বৃদ্ধি পাবে এবং ক্যাশআউটের মান বাড়বে।',
            'যেকোনো সময় "ক্যাশআউট" বাটনে ক্লিক করে বর্তমান মাল্টিপ্লায়ার অনুযায়ী জয়ী অর্থ নিরাপদে সংগ্রহ করুন।',
            'লুকানো মাইনে ক্লিক করলে তাৎক্ষণিকভাবে রাউন্ড সমাপ্ত হবে এবং বাজি বাজেয়াপ্ত হবে।'
          ],
          tip: 'কম মাইনে ঝুঁকি কম থাকে, আর বেশি মাইনে প্রতি ক্লিকে মাল্টিপ্লায়ার অত্যন্ত দ্রুত গতিতে বৃদ্ধি পায়।'
        }
      },
      mosaic2048: {
        name: 'টাইল ২০৪৮ ক্ল্যাশ',
        desc: 'টাইল মিলিয়ে ২০৪৮ স্কোর গড়ুন। ৫১২+ স্কোরে ১.২x, ১২০০+ স্কোরে ১.৬x এবং ২৫০০+ স্কোরে ২.২x পুরস্কার।',
        tutorial: {
          steps: [
            'মোবাইল স্ক্রিনে সোয়াইপ (Swipe) করে অথবা কিবোর্ডের Arrow কী / অন-স্ক্রিন বাটন দিয়ে টাইলগুলো একসাথে স্লাইড করুন।',
            'সমান সংখ্যার দুটি টাইল ধাক্কা খেলে যুক্ত হয়ে দ্বিগুণ মানের টাইল ও স্কোর তৈরি করে।',
            '৫১২+ স্কোরে ১.২x, ১২০০+ স্কোরে ১.৬x এবং ২৫০০+ স্কোরে ২.২x পেআউট টায়ার আনলক হয়।',
            'টার্গেট স্কোরে পৌঁছানোর পর "স্কোর সাবমিট ও সেটল" চাপুন অথবা আর কোনো চাল না থাকা পর্যন্ত বড় স্কোরের চেষ্টা করুন।'
          ],
          tip: 'বড় টাইলটি বোর্ডের যেকোনো এক কোণে ধরে রেখে প্রান্ত বরাবর সংখ্যা সাজালে বড় স্কোরে পৌঁছানো সহজ হয়।'
        }
      },
      speedBlitz: {
        name: 'স্পিড ম্যাথ ও লজিক ব্লিটজ',
        desc: '৩০ সেকেন্ডে দ্রুত গাণিতিক উত্তর দিন। কিবোর্ডের ১-৪ বা টাচ ব্যবহার করে ৬০০+ এ ১.৮x ও ১০০০+ এ ২.৫x জিতুন।',
        tutorial: {
          steps: [
            'রাউন্ড শুরুর সাথে সাথেই ৩০ সেকেন্ডের দ্রুত গাণিতিক কাউন্টডাউন শুরু হয়ে যাবে।',
            '৪টি অপশন থেকে দ্রুত সঠিক উত্তরটি স্পর্শ করুন অথবা কিবোর্ডের ১, ২, ৩, ৪ বাটন চাপুন।',
            'টানা সঠিক উত্তরে স্ট্রিক বোনাস যুক্ত হয় (প্রতি প্রশ্নে সর্বোচ্চ ১৮০ পয়েন্ট পর্যন্ত); ভুল উত্তরে স্ট্রিক শূন্যে নামে ও ৩০ পয়েন্ট কাটা যায়।',
            'সময় শেষে ৬০০+ স্কোরে ১.৮x এবং ১০০০+ স্কোরে ২.৫x পুরস্কার পেআউট পাবেন।'
          ],
          tip: 'তাড়াহুড়োয় ভুল না করে টানা ৫টি সঠিক উত্তরের স্ট্রিক ধরে রাখলে প্রতি প্রশ্নে ১৮০ পয়েন্ট পাওয়া যায়।'
        }
      },
      memoryFlip: {
        name: 'প্যাটার্ন মেমোরি ম্যাট্রিক্স',
        desc: '৪x৪ বোর্ডের ১৬টি কার্ড থেকে ৮ জোড়া রত্ন দ্রুত মেলান। কম চালে সম্পূর্ণ বোর্ড ক্লিয়ার করে ২.২x পর্যন্ত জিতুন।',
        tutorial: {
          steps: [
            '৪x৪ গ্রিডে ১৬টি কার্ড মুখ-ঢাকা অবস্থায় সাজানো থাকে—সরাসরি কার্ডে ক্লিক করে খেলা শুরু করুন।',
            'একবারে দুটি করে কার্ড উল্টে আইকনের অবস্থান মনে রাখুন; মিললে কার্ড দুটি খোলা থাকবে।',
            '১২ বা কম চালে সব জোড়া মেলালে ২.২x, ১৬ চালের মধ্যে ১.৬x এবং ২০ চালের মধ্যে ১.২x পেআউট পাবেন।',
            'টানা নির্ভুল জোড়া মেলালে অতিরিক্ত স্ট্রিক বোনাস স্কোর জমা হয়।'
          ],
          tip: 'প্রথম কয়েক চালে নির্দিষ্ট সারি ধরে কার্ড দেখলে পরবর্তী জোড়াগুলো দ্রুত মনে রাখা ও মেলানো যায়।'
        }
      },
      diceDuel: {
        name: 'ট্যাকটিক্যাল ডাইস ডুয়েল',
        desc: 'সোলো মোডে জোনে বাজি ধরুন (Lucky 7-এ ৩.৫x) অথবা ২-৪ প্লেয়ার ব্যাটেল মোডে ৩ রাউন্ডের লড়াইয়ে সম্পূর্ণ পট জিতুন।',
        tutorial: {
          steps: [
            'সোলো মোডে ৫টি প্রিডিকশন জোনের যেকোনো একটি বেছে নিন: Low (২–৬), Lucky 7 (৩.৫x), High (৮–১২), Even বা Odd।',
            '"ডাইস রোল করুন" চাপলে দুটি ছক্কা ঘুরবে—যোগফল আপনার জোনে পড়লে তৎক্ষণাৎ পেআউট পাবেন।',
            '২–৪ প্লেয়ার ব্যাটেল মোডে সবাই ক্রমানুসারে ৩ রাউন্ড ডাইস রোল করবেন।',
            '৩ রাউন্ড শেষে যার মোট স্কোর সর্বোচ্চ হবে তিনি সম্পূর্ণ টেবিল পট ও প্রাইজমানি জিতবেন।'
          ],
          tip: 'সোলো মোডে Even/Odd বা Low/High হলো নিরাপদ পছন্দ, আর বড় মাল্টিপ্লায়ারের জন্য Lucky 7 আদর্শ।'
        }
      },
      colorReflex: {
        name: 'ক্রোমা রিফ্লেক্স স্প্রিন্ট',
        desc: '২৫ সেকেন্ডে লেখার কালির রঙ (ইঙ্ক) চিহ্নিত করুন। কিবোর্ডের ১-৪ বা বাটনে ৫৫০+ এ ১.৭x ও ৯০০+ এ ২.৪x জিতুন।',
        tutorial: {
          steps: [
            '২৫ সেকেন্ডের কাউন্টডাউনে স্ক্রিনে রঙের নাম ভিন্ন কালিতে ফুটে উঠবে।',
            'শব্দটি কী লেখা আছে তা উপেক্ষা করুন—লেখাটির কালির রঙ (Ink Color) অনুযায়ী বাটন বা কিবোর্ডের ১–৪ চাপুন।',
            'সঠিক রঙে স্ট্রিক ও পয়েন্ট দ্রুত বাড়বে; ভুল রঙে চাপলে স্ট্রিক শূন্য হবে এবং ৪০ পয়েন্ট কাটা যাবে।',
            'সময় শেষে ৫৫০+ স্কোরে ১.৭x এবং ৯০০+ স্কোরে ২.৪x পেআউট পুরস্কার পাবেন।'
          ],
          tip: 'শব্দ পড়ার বদলে কেবল বর্ণের রঙের দিকে দৃষ্টি নিবদ্ধ রাখলে ব্রেন কনফিউশন এড়িয়ে দ্রুত সঠিক উত্তর দেওয়া যায়।'
        }
      },
      ludoArena: {
        name: 'রয়্যাল লুডু ক্লাসিক',
        desc: 'ক্লাসিক ১৫x১৫ বোর্ডে ২-গুটি (২.২x) বা ৪-গুটি (২.৮x) মোডে খেলুন। বিপক্ষের গুটি কাটুন ও কেন্দ্রে পৌঁছে জয়ী হন।',
        tutorial: {
          steps: [
            'উপরে ২-গুটি (২.২x ফাস্ট) অথবা ৪-গুটি (২.৮x ক্লাসিক) মোড বেছে নিয়ে সরাসরি ডাইসে ক্লিক করে খেলা শুরু করুন।',
            'বেজ থেকে গুটি বের করতে ছক্কায় ৬ তুলতে হবে; চাল অনুযায়ী হাইলাইট করা উজ্জ্বল গুটিতে ট্যাপ করুন।',
            'তারকাচিহ্নিত নিরাপদ ঘর ছাড়া অন্য ঘরে বটের গুটির ওপর পড়লে তা কেটে বেজে ফেরত যাবে ও বোনাস চাল পাবেন।',
            'বট প্রতিপক্ষের আগে নিজের সব গুটি কেন্দ্রের হোমে পৌঁছাতে পারলেই ম্যাচ ও সম্পূর্ণ পেআউট জিতবেন।'
          ],
          tip: 'তারকাচিহ্নিত নিরাপদ ঘরে গুটি রাখলে প্রতিপক্ষ কাটতে পারে না; ঝুঁকিপূর্ণ স্থানে গুটি একা ফেলে রাখবেন না।'
        }
      },
      sholoGuti: {
        name: '১৬ গুটি (ষোল গুটি) স্ট্র্যাটেজি',
        desc: 'বাংলার ঐতিহ্যবাহী ৩৭-পয়েন্টের ১৬ গুটি বোর্ড। রেখা বরাবর চাল ও চেইন জাম্পে প্রতিপক্ষের গুটি খেয়ে ২.৪x জিতুন।',
        tutorial: {
          steps: [
            'বোর্ডের নিচের ১৬টি সবুজ গুটি আপনার; একটি গুটি সিলেক্ট করে রেখা বরাবর পাশের খালি বিন্দুতে সরান।',
            'প্রতিপক্ষের গুটির ঠিক পেছনের বিন্দু খালি থাকলে লাফ (Jump) দিয়ে গুটিটি কেটে ফেলতে পারবেন।',
            'কাটার সুযোগ থাকলে গুটির চারপাশে সোনালী রিং নির্দেশিত হবে; পরপর কাটার সুযোগ থাকলে এক চালেই চেইন জাম্প চলবে।',
            'প্রতিপক্ষের সব ১৬টি গুটি নিঃশেষ করলে অথবা প্রতিপক্ষকে চালহীন (Block) করতে পারলে ২.৪x পুরস্কার জিতবেন।'
          ],
          tip: 'কেন্দ্রের ৫x৫ পয়েন্টের নিয়ন্ত্রণ ধরে রাখলে চতুর্দিকে একাধিক চেইন জাম্পের চমৎকার সুযোগ তৈরি হয়।'
        }
      },
      carromClash: {
        name: 'ক্যারম স্ট্রাইক ক্ল্যাশ',
        desc: 'রিয়েল ফিজিক্স বোর্ডে প্রি-সেট এইম বা ড্র্যাগ করে স্ট্রাইক করুন। ৫টি সাদা গুটি ও কুইন পকেট করে ২.৩x জিতুন।',
        tutorial: {
          steps: [
            'বেজলাইনে স্ট্রাইকার বসিয়ে দ্রুত কোণ নির্বাচন (বাম, কেন্দ্র, ডান পকেট) ও পাওয়ার সেট করে স্ট্রাইক করুন।',
            'বোর্ডে স্ট্রাইকার সরাসরি ড্র্যাগ করেও যেকোনো কোণে নিখুঁত শট নেওয়া যায়।',
            'আপনার লক্ষ্য সব ৫টি সাদা গুটি পকেট করা; লাল কুইন পকেট করলে একই বা পরবর্তী শটে একটি সাদা গুটি দিয়ে কভার করতে হবে।',
            'বটের সব কালো গুটি শেষ হওয়ার আগেই সব সাদা গুটি ও কভার করা কুইন পকেট করলে ২.৩x পেআউট জিতবেন।'
          ],
          tip: 'একটি সাদা গুটি পকেট করলে অতিরিক্ত বোনাস শট পাওয়া যায়—কুইন পকেটের আগে সহজ সাদা গুটি কাছে রাখুন।'
        }
      },
      snakesLadders: {
        name: 'সাপ-লুডু স্প্রিন্ট (১–১০০)',
        desc: 'মই বেয়ে দ্রুত উপরে উঠুন আর সাপ এড়িয়ে সবার আগে ১০০ নম্বর ঘরে পৌঁছান। জিতলে ২.০x পেআউট।',
        tutorial: {
          steps: [
            'আপনার চালে "Roll Dice" বা ছক্কায় ক্লিক করে প্রাপ্ত সংখ্যা অনুযায়ী বোর্ডে এগিয়ে যান।',
            'মইয়ের গোড়ায় পৌঁছালে স্বয়ংক্রিয়ভাবে মই বেয়ে শীর্ষে উঠে বড় দূরত্ব পার করে ফেলবেন।',
            'সাপের মাথায় পড়লে লেজ বরাবর নিচে নেমে যেতে হবে—বিশেষ করে ৯৯ নম্বরের সাপটি এড়িয়ে চলুন।',
            'বট প্রতিপক্ষের আগে ঠিক ১০০ নম্বর ঘরে পৌঁছাতে পারলে ২.০x পেআউট জিতবেন।'
          ],
          tip: '১০০ ঘরের কাছাকাছি পৌঁছালে বাকি দূরত্বের সমান বা কম সংখ্যা উঠলেই এগোনো সম্ভব হয়।'
        }
      },
      rummy: {
        name: 'রামি রয়্যাল (১৩ কার্ড)',
        desc: 'ক্যাসিনো ওভাল টেবিলে ১৩টি কার্ড পিওর সিকোয়েন্স ও সেটে সাজান। ডেডউড কমিয়ে সবার আগে ডিক্লেয়ার করে ২.৪x জিতুন।',
        tutorial: {
          steps: [
            'টেবিলের সেন্টার স্টক বা খোলা ডিসকার্ড পাইল থেকে ১টি কার্ড টানুন এবং অপ্রয়োজনীয় ১টি কার্ড ডিসকার্ড করুন।',
            'কার্ডগুলোকে অন্তত ১টি পিওর সিকোয়েন্স (একই স্যুটের পরপর ৩+ কার্ড, জোকার ছাড়া) এবং বৈধ সেট/সিকোয়েন্সে সাজান।',
            'টেবিলের ওয়াইল্ড জোকার কার্ডকে যেকোনো সেটে পরিপূরক হিসেবে ব্যবহার করা যায়।',
            'সকল কার্ড মিলে গেলে "ডিক্লেয়ার ও জয়" বাটনে ক্লিক করে টেবিল চ্যাম্পিয়ন হন এবং ২.৪x পর্যন্ত পেআউট পান।'
          ],
          tip: 'শুরুতেই একই স্যুটের ৩টি কার্ড দিয়ে পিওর সিকোয়েন্স নিশ্চিত করলে প্রতিপক্ষ ডিক্লেয়ার করলেও পেনাল্টি সর্বনিম্ন থাকে।'
        }
      },
      teenPatti: {
        name: 'তিন পাত্তি ক্লাসিক',
        desc: 'বুট, ব্লাইন্ড, সীন চাল ও সাইড শো সহ আসল ৩-কার্ড তিন পাত্তি টেবিল। সেরা ৩-কার্ড হ্যান্ডে পট জিতে ২.৫x পান।',
        tutorial: {
          steps: [
            'সবাই ১ চিপ বুট জমা দিয়ে ৩টি মুখ-ঢাকা কার্ড পান এবং সবাই ব্লাইন্ডে খেলা শুরু করেন।',
            'কার্ড না দেখে ১x "Blind" চাল দিন অথবা কার্ড দেখে (Seen) দ্বিগুণ স্টেকে "Chaal" দিন।',
            '৩+ জন থাকলে উভয় সীন খেলোয়াড় "Side Show" চাইতে পারেন (পূর্ববর্তী খেলোয়াড় Accept/Refuse করতে পারেন)।',
            'মাত্র ২ জন বাকি থাকলে Show ডাকা যায় (তবে সীন খেলোয়াড় ব্লাইন্ড খেলোয়াড়কে Show ডাকতে পারেন না)। হ্যান্ড র‍্যাংক: ট্রেইল > পাক্কি রান > রান > রঙ > জোড়া > হাই কার্ড।'
          ],
          tip: 'হাত সমান হলে Show বা Side Show অনুরোধকারী হারে; তাই শক্তিশালী হাত বা ব্লাইন্ড সুবিধা বুঝে চাল দিন।'
        }
      },
      hazari: {
        name: 'হাজারী (৯ তাস শোডাউন)',
        desc: '৯টি কার্ডকে ৩টি শক্তিশালী সেটে ভাগ করুন অথবা অটো বেস্ট সর্ট চাপুন। ৩ রাউন্ডের শোডাউনে সর্বোচ্চ পয়েন্টে ২.৪x জিতুন।',
        tutorial: {
          steps: [
            '৯টি কার্ড ডিল হবে—সেগুলোকে শক্তিশালী (Top), মাঝারি ও সাধারণ ৩টি সেটে সাজান বা "অটো বেস্ট সর্ট" চাপুন।',
            'টিন পাত্তি র‍্যাংক (Troy > Color Run > Run > Color > Pair > Indi) অনুযায়ী প্রতিপক্ষের সাথে ৩ রাউন্ডের সেট তুলনা হবে।',
            'প্রতি রাউন্ড জয়ের মাধ্যমে কার্ডের পয়েন্ট সংগ্রহ করুন (A/K/Q/J/10 = ১০ পয়েন্ট, ৯–২ = ৫ পয়েন্ট)।',
            'তিন রাউন্ড মিলিয়ে সর্বাধিক পয়েন্ট অর্জনকারী খেলোয়াড় পুরো ম্যাচ ও ২.৪x পেআউট জিতে নেবেন।'
          ],
          tip: 'কেবল ১টি সেটে সব বড় কার্ড না দিয়ে অন্তত ২টি সেট জেতার মতো করে ভারসাম্যপূর্ণভাবে কার্ড ভাগ করুন।'
        }
      },
      twentyNine: {
        name: '২৯ তাস (২v২ পার্টনারশিপ)',
        desc: '৪ প্লেয়ার ২v২ পার্টনারশিপ ম্যাচ। ১৬-২৮ বিড জিতুন, গোপন ট্রাম্প কাটুন এবং ২৯ ডেক পয়েন্টে ২.১x ম্যাচ জিতুন।',
        tutorial: {
          steps: [
            '৪ জন মিলে ২v২ পার্টনারশিপ: আপনি ও উত্তর পাশের পার্টনার বনাম পূর্ব ও পশ্চিমের প্রতিপক্ষ টিম।',
            '১৬ থেকে ২৮ পর্যন্ত বিড হবে; সর্বোচ্চ বিডার টিম গোপনে ট্রাম্প (Trump) স্যুট নির্ধারণ করবে।',
            'চলাকালীন স্যুটের কার্ড না থাকলে হিডেন ট্রাম্প উন্মোচন করে হাত কাটতে পারবেন।',
            'পয়েন্ট কার্ড: গোলাম (J) = ৩, নয় (9) = ২, টেক্কা (A) = ১, দশ (10) = ১; বিড সফল হলে ২.১x পেআউট পাবেন।'
          ],
          tip: 'হাতে একাধিক গোলাম ও নয় থাকলে সাহসী বিড নিন; পার্টনার হাত জিতলে ছোট কার্ড দিয়ে পার্টনারকে সমর্থন দিন।'
        }
      },
      callBridge: {
        name: 'কল ব্রিজ পার্টনারশিপ',
        desc: '২v২ টিম অথবা ৪-প্লেয়ার সোলো ট্রিক-টেকিং গেম। ♠ (Spades) স্থায়ী ট্রাম্প! নিজের কল পূরণ করে ২.২x জিতুন।',
        tutorial: {
          steps: [
            'রাউন্ডের শুরুতে ২v২ পার্টনারশিপ বা ৪P সোলো মোড বেছে নিয়ে আপনার প্রত্যাশিত হাতের সংখ্যা (Call) দিন।',
            'চলমান স্যুটের সবচেয়ে বড় কার্ড দিয়ে হাত জিততে হবে; স্যুট না থাকলে স্থায়ী ট্রাম্প ♠ (Spades) দিয়ে হাত কাটুন।',
            'পার্টনারশিপ মোডে আপনার ও পার্টনারের কলের যোগফল এবং জেতা হাতের সংখ্যা যৌথভাবে হিসাব হবে।',
            'কলের সমান বা তার বেশি হাত জিতলে সম্পূর্ণ পয়েন্ট ও ২.২x পেআউট পাবেন; কল মিস করলে পেনাল্টি হবে।'
          ],
          tip: 'পার্টনার যদি হাত জিততে চলেছে তবে ছোট কার্ড ফেলে ট্রাম্প বাঁচিয়ে রাখুন পরবর্তী কঠিন রাউন্ডের জন্য।'
        }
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
      gatewayCard: 'ব্যাংক / কার্ড',
      tutorialToggleDeposit: 'কিভাবে ডিপোজিট করবেন?',
      tutorialToggleWithdraw: 'কিভাবে উত্তোলন (Withdraw) করবেন?',
      tutorialHide: 'টিউটোরিয়াল লুকান',
      watchDepositReel: 'ডিপোজিট টিউটোরিয়াল রিলস দেখুন',
      watchWithdrawReel: 'উত্তোলন টিউটোরিয়াল রিলস দেখুন',
      depositReelTitle: 'ডিপোজিট করার নিয়ম',
      withdrawReelTitle: 'উত্তোলন (Withdraw) করার নিয়ম',
      depositTutorial: {
        steps: [
          'প্রথমে বিকাশ, নগদ, রকেট বা ব্যাংক থেকে পেমেন্ট মাধ্যম বেছে নিয়ে মার্চেন্ট নম্বরটি কপি করুন।',
          'আপনার মোবাইল ওয়ালেট অ্যাপ থেকে কপি করা নম্বরে "Send Money / Cash In" করে TrxID কপি করুন।',
          'ফর্মে ডিপোজিটের পরিমাণ (৳), আপনার প্রেরক নম্বর এবং পাওয়া TrxID টি সঠিকভাবে লিখুন।',
          '"ডিপোজিট রিকোয়েস্ট পাঠান" বাটনে ক্লিক করুন—যাচাই শেষে ব্যালেন্স ওয়ালেটে যুক্ত হবে।'
        ],
        tip: 'সঠিক TrxID ও প্রেরক নম্বর দিলে অ্যাডমিন যাচাই দ্রুত সম্পন্ন হয় এবং কোনো দেরি হয় না।'
      },
      withdrawTutorial: {
        steps: [
          '"দ্রুত উইথড্রয়াল" ট্যাবে গিয়ে বিকাশ, নগদ, রকেট বা ব্যাংক পেমেন্ট মাধ্যম নির্বাচন করুন।',
          'উত্তোলনের পরিমাণ (৳) লিখুন অথবা কুইক বাটন (৳৩০০/৳৫০০) থেকে বেছে নিন।',
          'আপনার টাকা গ্রহণের সঠিক ১১-ডিজিটের ওয়ালেট নম্বর দিন এবং ২এফএ চালু থাকলে ৬-ডিজিটের কোড লিখুন।',
          '"দ্রুত উইথড্রয়াল অনুরোধ করুন" চাপুন—টাকা সাময়িক লকে যাবে এবং যাচাইয়ের পর আপনার নম্বরে পাঠানো হবে।'
        ],
        tip: 'দ্রুত ও নিরাপদ পেআউটের জন্য প্রোফাইল থেকে ২এফএ (2FA) ও আপনার পেমেন্ট নম্বর সেভ করে রাখুন।'
      }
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
      receiptTitle: 'লেনদেনের বিস্তারিত রসিদ',
      searchPlaceholder: 'ট্রানজ্যাকশন আইডি, TrxID বা ধরন খুঁজুন...'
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
    referral: {
      title: 'বন্ধুদের রেফার করুন ও বোনাস জিতুন',
      subtitle: 'আপনার রেফারেল কোড বা ইনভাইট লিংক শেয়ার করুন—প্রতিটি সফল আমন্ত্রণে আপনি পাবেন ৳৫০ এবং আপনার বন্ধু পাবে ৳২৫ বোনাস।',
      yourCodeLabel: 'আপনার রেফারেল কোড',
      inviteLinkLabel: 'আপনার ইনভাইট লিংক',
      copyCode: 'কোড কপি করুন',
      copyLink: 'লিংক কপি করুন',
      shareBtn: 'শেয়ার করুন',
      friendsInvited: 'সফল রেফারেল',
      referralEarned: 'রেফারেল থেকে মোট আয়',
      rewardSplit: 'প্রতি আমন্ত্রণে পুরস্কার',
      rewardSplitDesc: 'আপনি ৳৫০ · বন্ধু ৳২৫',
      redeemTitle: 'বন্ধুর রেফারেল কোড ব্যবহার করুন',
      redeemSubtitle: 'কোনো বন্ধুর আমন্ত্রণে যোগ দিয়ে থাকলে তার কোডটি এখানে দিয়ে সাথে সাথে ৳২৫ বোনাস নিন (একবারই ব্যবহারযোগ্য)।',
      redeemPlaceholder: 'যেমন: KPA1B2C3',
      redeemBtn: 'কোড যাচাই ও ৳২৫ বোনাস নিন',
      redeeming: 'যাচাই হচ্ছে...',
      redeemedTitle: 'রেফারেল বোনাস সংগৃহীত হয়েছে',
      redeemedDesc: 'আপনি সফলভাবে রেফারেল কোড ব্যবহার করে ৳২৫ বোনাস গ্রহণ করেছেন।',
      historyTitle: 'আমন্ত্রিত বন্ধুদের তালিকা',
      noHistory: 'এখনো কোনো বন্ধু আপনার রেফারেল কোড ব্যবহার করে যোগ দেয়নি।',
      colFriend: 'বন্ধু',
      colBonus: 'আপনার বোনাস',
      colDate: 'সময়',
      colStatus: 'অবস্থা'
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
        publicPanel: 'পাবলিক প্যানেল',
        notifications: 'নোটিফিকেশন পাঠান',
        support: 'সাপোর্ট চ্যাট',
        roles: 'রোল ও পারমিশন',
        settings: 'গেটওয়ে সেটিংস'
      },
      adminCommissionRecipientUid: 'অ্যাডমিন কমিশন জমার আইডি (Admin UID)',
      setMyId: 'আমার আইডি সেট করুন',
      sync: {
        lastUpdated: 'সর্বশেষ আপডেট',
        waiting: 'সিঙ্ক হচ্ছে...',
        refresh: 'রিফ্রেশ',
        refreshing: 'সিঙ্ক হচ্ছে...',
        autoOn: 'অটো সিঙ্ক',
        autoOff: 'অটো বন্ধ',
        autoTooltipOn: 'স্বয়ংক্রিয় সিঙ্ক চালু (প্রতি ৩০ সেকেন্ডে) — বন্ধ করতে ক্লিক করুন',
        autoTooltipOff: 'স্বয়ংক্রিয় সিঙ্ক বন্ধ — প্রতি ৩০ সেকেন্ডে সিঙ্ক চালু করতে ক্লিক করুন',
        manualTooltip: 'সার্ভার থেকে অ্যানালিটিক্স ও সিস্টেম সেটিংস এখনই রিফ্রেশ করুন',
        syncedToast: 'অ্যানালিটিক্স ও সিস্টেম সেটিংস সার্ভার থেকে সিঙ্ক হয়েছে!',
        syncErrorToast: 'সিঙ্ক ব্যর্থ হয়েছে। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
        offlineNotice: 'অফলাইন — লাইভ সিঙ্ক বন্ধ'
      }
    }
  },
  en: {
    brand: 'KhelaPay Arena',
    nav: {
      dashboard: 'Dashboard',
      dailyAccount: 'Daily Account',
      games: 'Games Zone',
      tournaments: 'Tournaments',
      wallet: 'Wallet & Pay',
      transactions: 'Ledger & Earnings',
      referral: 'Referral',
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
      adminLogin: 'Admin Portal',
      adminLoginTitle: 'Admin Login Portal',
      adminLoginSubtitle: 'Authorized system administrators only',
      heroKicker: 'Skill-Based Gaming & Tournament Platform',
      heroTitle: 'Play with Skill, Cash Out Fast via bKash & Nagad',
      heroSubtitle:
        'Competitive browser games, structured tournaments, transparent transaction logs, TOTP two-factor security, and real-time in-app support.',
      heroPrimaryCta: 'Get Started (৳100 Starter Bonus)',
      heroSecondaryCta: 'Explore Games',
      statPayoutSpeed: 'Fast Withdrawal Verification',
      statGateways: 'bKash, Nagad, Rocket & Card',
      statSecurity: 'TOTP 2FA & Transparent Ledger',
      statGames: '16 Skill & Partnership Games',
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
      winStreak: 'Win Streak',
      winStreakMilestone: '🔥 3+ Win Streak Milestone Reached!',
      earningsTitle: 'Earnings Source Breakdown',
      earningsGame: 'Game Winnings',
      earningsTournament: 'Tournament Prizes',
      earningsBonus: 'Bonuses & Refunds',
      earningsDeposit: 'Total Deposited',
      quickPlayTitle: 'Quick-Launch Games',
      recentLedgerTitle: 'Recent Transparent Ledger',
      liveTournamentsTitle: 'Active Tournaments',
      viewAll: 'View All',
      dailyCheckIn: {
        title: 'Daily Check-In Reward',
        subtitle: 'Claim a bonus once every 24 hours—keep your daily streak alive for bigger rewards.',
        streakLabel: 'Current Streak',
        daysUnit: 'days',
        dayLabel: 'Day',
        claimBtn: 'Claim Bonus',
        claiming: 'Claiming...',
        claimedLabel: 'Claimed Today',
        nextIn: 'Next check-in in',
        readyNow: 'Ready to claim',
        offlineNote: 'Connect to the internet to claim today’s bonus.'
      }
    },
    games: {
      title: 'Skill Games Arena',
      subtitle: 'Choose a stake or free practice mode and earn instant multipliers based on your performance.',
      selectStake: 'Select Entry Stake',
      practiceMode: 'Free Practice (৳0)',
      insufficientBalance: 'Insufficient available balance. Please deposit funds.',
      tournamentBadge: 'Tournament Mode Active',
      exitTournament: 'Exit Tournament Mode',
      tutorialToggle: 'How to Play',
      tutorialHide: 'Hide Tutorial',
      tutorialHeading: 'Step-by-Step Guide',
      tutorialTipLabel: 'Tip',
      watchReel: 'Watch Screen Tutorial Reel',
      reelLabel: 'Reel',
      reelSubtitle: 'Screen Video Tutorial',
      reelPlay: 'Play',
      reelPause: 'Pause',
      reelReplay: 'Replay',
      reelPrevGame: 'Prev Game',
      reelNextGame: 'Next Game',
      reelStepLabel: 'Step',
      voiceOn: 'Voice On',
      voiceOff: 'Voice Off',
      voiceNarrating: 'Voice Guide',
      cards21: {
        name: 'Royal 21 Card Duel',
        desc: 'Strategic 21 card table against the dealer. Earn 2.0x on win and 2.5x on natural 21.',
        tutorial: {
          steps: [
            'Entering the game automatically deals 2 cards to you and 2 cards to the dealer.',
            'Choose Hit to draw another card toward 21, or Stand to lock in your current total.',
            'Aces count as 11 or 1 and face cards (J, Q, K) count as 10; going over 21 busts immediately.',
            'The dealer draws until reaching at least 17—beat the dealer total for 2.0x or hit Natural 21 for 2.5x.'
          ],
          tip: 'A two-card 21 pays 2.5x; standing on 17+ when the dealer shows 4–6 reduces bust risk.'
        }
      },
      treasureGrid: {
        name: 'Emerald Vault Grid',
        desc: 'Uncover emerald crystals across a 5x5 tactical grid. Cash out anytime before hitting a hazard.',
        tutorial: {
          steps: [
            'Select your hazard count (3, 4, or 6 mines) and click any grid crystal tile to start.',
            'Uncover safe emerald crystals—each safe crystal immediately raises your payout multiplier.',
            'Press Cash Out anytime to lock in your current multiplier payout and transfer winnings to your wallet.',
            'Uncovering a hidden mine triggers a hazard explosion and forfeits the match stake.'
          ],
          tip: 'Fewer mines give steadier streaks, while more mines boost the multiplier per tile much faster.'
        }
      },
      mosaic2048: {
        name: 'Tile 2048 Clash',
        desc: 'Merge numbered ceramic tiles strategically. Score 512+ for 1.2x, 1200+ for 1.6x, 2500+ for 2.2x.',
        tutorial: {
          steps: [
            'Swipe directly across the 4x4 board on mobile, or use keyboard arrow keys and on-screen directional buttons.',
            'Matching tiles that collide merge into double their value and accumulate score points.',
            'Reach target tiers at 512+ (1.2x), 1200+ (1.6x), and 2500+ (2.2x).',
            'Press Submit & Settle Score once your target multiplier is reached, or merge until no moves remain.'
          ],
          tip: 'Anchor your highest tile in one corner and build descending values along that edge.'
        }
      },
      speedBlitz: {
        name: 'Speed Math & Logic Blitz',
        desc: 'Solve rapid arithmetic challenges in 30 seconds. Score 600+ for 1.8x and 1000+ for 2.5x.',
        tutorial: {
          steps: [
            'The 30-second rapid sprint begins immediately upon entering the match.',
            'Tap the correct answer choice or press keys 1, 2, 3, or 4 on your keyboard.',
            'Consecutive correct answers build streak bonuses (up to 180 points/question); mistakes deduct 30 points.',
            'Finish the 30s sprint with 600+ points for 1.8x or 1000+ points for 2.5x payout.'
          ],
          tip: 'A 5-answer streak boosts every correct prompt up to 180 points, so accuracy beats blind guessing.'
        }
      },
      memoryFlip: {
        name: 'Pattern Memory Matrix',
        desc: 'Match all 8 geometric tile pairs on the 4x4 grid with minimal moves for up to 2.2x payout.',
        tutorial: {
          steps: [
            '16 tiles are dealt face-down across the 4x4 grid—click any tile to begin revealing pairs.',
            'Flip two tiles per move; matching symbols stay open and grant streak bonus points.',
            'Clear the entire board in 12 moves or fewer for 2.2x, 16 or fewer for 1.6x, or 20 or fewer for 1.2x.',
            'Mismatched tiles flip back face-down after a brief view so you can memorize their coordinates.'
          ],
          tip: 'Open tiles systematically row by row on your first turns to map out pairs quickly.'
        }
      },
      diceDuel: {
        name: 'Tactical Dice Duel',
        desc: 'Pick a target zone on twin dice (3.5x on Lucky 7) or compete in a 3-round 2-4P Battle for the full pot.',
        tutorial: {
          steps: [
            'In Solo mode, select one of 5 target zones: Low (2–6), Lucky 7 (3.5x), High (8–12), Even, or Odd.',
            'Click Roll Twin Dice to throw the dice—matching your target zone triggers instant payout.',
            'In 2–4 Player Battle mode, players roll across 3 competitive rounds.',
            'The player with the highest cumulative score across all 3 rounds wins the entire table pot.'
          ],
          tip: 'Low, High, Even, and Odd offer steady hit rates, while Lucky 7 targets high-multiplier swings.'
        }
      },
      colorReflex: {
        name: 'Chroma Reflex Sprint',
        desc: 'Identify the true ink color under Stroop interference in 25 seconds. Score 550+ for 1.7x or 900+ for 2.4x.',
        tutorial: {
          steps: [
            'During the 25-second sprint, color names appear styled in conflicting ink hues.',
            'Ignore what the word reads—tap the button matching the physical ink color or press keys 1–4.',
            'Each correct match extends your streak and increases points earned per click; errors reset your streak.',
            'Finish with 550+ points for 1.7x or 900+ points for 2.4x payout.'
          ],
          tip: 'Focus on the visual color hue rather than reading the letters to maintain an unbroken streak.'
        }
      },
      ludoArena: {
        name: 'Royal Ludo Classic',
        desc: 'Race tokens on the classic 15x15 board in 2-Token (2.2x) or 4-Token (2.8x) mode. Capture rivals and reach home.',
        tutorial: {
          steps: [
            'Toggle 2-Token (2.2x Fast) or 4-Token (2.8x Classic) in the header and click the dice tray to roll.',
            'Roll a 6 to deploy a token from your yard, then click any highlighted token to advance.',
            'Landing on a rival token outside star-marked safe squares sends it back and grants a bonus roll.',
            'Move all of your tokens into the center home triangle before the bot to win the full payout.'
          ],
          tip: 'Park tokens on star safe squares whenever possible to guard against captures.'
        }
      },
      sholoGuti: {
        name: 'Sholo Guti (16 Beads)',
        desc: 'Traditional 37-point Bengali 16 Beads strategy board. Chain tactical jumps to capture all rival beads for 2.4x payout.',
        tutorial: {
          steps: [
            'You control the bottom 16 emerald beads; click a bead and move one step along any connected line.',
            'Jump over an adjacent bot bead into an empty collinear node directly behind it to capture it.',
            'Available captures are highlighted with golden pulsing rings; chain consecutive jumps in the same turn.',
            'Eliminate all 16 rival beads or block every opponent move to win the 2.4x payout.'
          ],
          tip: 'Control the center 5x5 intersections early to open multi-directional chain captures.'
        }
      },
      carromClash: {
        name: 'Carrom Strike Clash',
        desc: 'Real-physics Carrom with 1-tap aim presets and drag aiming. Pocket 5 white pieces and cover the Queen for 2.3x.',
        tutorial: {
          steps: [
            'Position your striker along the bottom baseline and select 1-tap Aim Presets (Left, Center, Right) or drag to aim.',
            'Set your strike power using presets (45%, 75%, 100%) or power slider and release to strike.',
            'Pocket all 5 white carrom men; if you sink the red Queen, pocket a white piece next to cover it.',
            'Clear all white pieces and the covered Queen before the bot clears all black pieces to win 2.3x.'
          ],
          tip: 'Pocketing your own white piece earns an extra turn—set up an easy white shot before taking the Queen.'
        }
      },
      snakesLadders: {
        name: 'Snakes & Ladders Sprint',
        desc: 'Climb wooden ladders, dodge serpents, and reach square 100 ahead of the bot opponent for 2.0x payout.',
        tutorial: {
          steps: [
            'Click the dice on your turn to advance along the numbered 1–100 board path.',
            'Land at the base of a wooden ladder to climb straight up to its top square.',
            'Avoid serpent heads—landing on one slides your token down to its tail (watch out for snake 99).',
            'Reach square 100 ahead of the bot opponent to claim the 2.0x payout.'
          ],
          tip: 'Near square 100, you need the exact roll or less to land cleanly—plan around the snake on 99.'
        }
      },
      rummy: {
        name: '13-Card Rummy Royal',
        desc: 'Oval casino table for 13-card rummy. Form pure sequences and sets, minimize deadwood, and declare for up to 2.4x.',
        tutorial: {
          steps: [
            'Draw one card each turn from either the closed center stock or open discard pile.',
            'Arrange your cards into at least 1 Pure Sequence (3+ consecutive cards of same suit, no joker) plus sets.',
            'The wild joker displayed on the table can substitute for any card in sets and impure runs.',
            'Once all cards are melded, hit Declare & Win to take the table pot for up to 2.4x.'
          ],
          tip: 'Lock in a same-suit 3-card Pure Sequence first—it protects your score even if someone declares.'
        }
      },
      teenPatti: {
        name: 'Teen Patti Classic',
        desc: 'Authentic 3-card table with Boot, Blind, Chaal, and Side Show. Win the pot up to 2.5x.',
        tutorial: {
          steps: [
            'Everyone posts 1 Boot chip and receives 3 face-down cards, starting Blind.',
            'Bet 1x Blind without looking, or See your cards and play 2x Chaal.',
            'With 3+ active players, Seen players may request a Side Show from the previous Seen player (who can Accept or Refuse).',
            'Call Show only when 2 players remain (a Seen player cannot call Show against a Blind player). Ranks: Trail > Pure Seq > Seq > Color > Pair > High Card.'
          ],
          tip: 'On an exact tie in Show or Side Show, the caller/requester loses—use Blind pressure wisely!'
        }
      },
      hazari: {
        name: 'Hazari 9-Card Showdown',
        desc: 'Split 9 dealt cards into 3 ordered trios or tap Auto Best Sort. Win 3-round showdown comparisons for up to 2.4x.',
        tutorial: {
          steps: [
            '9 cards are dealt—organize them into Top (strongest), Middle, and Lowest trios, or tap Auto Best Sort.',
            'Hand strength follows Teen Patti tiers (Troy > Color Run > Run > Color > Pair > Indi).',
            'Submit sets to compare trio-by-trio across 3 showdown rounds against table opponents.',
            'Collect Hazari card points (A/K/Q/J/10 = 10, 9–2 = 5); highest aggregate score wins 2.4x.'
          ],
          tip: 'Balance at least two solid trios instead of stacking one unbeatable hand and losing two.'
        }
      },
      twentyNine: {
        name: '29 Card Partnership (2v2)',
        desc: '2v2 Partnership match. Win the 16–28 auction, choose the secret trump, and capture 29 deck points for 2.1x.',
        tutorial: {
          steps: [
            '4-player 2v2 Partnership: You & North partner vs East & West rival team.',
            'Bid 16–28 in the auction; the highest bidder secretly sets the hidden Trump suit.',
            'Follow led suit; if void, reveal the hidden Trump to cut the trick.',
            'Point cards: Jack (3), Nine (2), Ace (1), Ten (1); making your team bid wins the 2.1x payout.'
          ],
          tip: 'Count Jacks (3 pts) and Nines (2 pts) carefully—together they make up 20 of the 29 points.'
        }
      },
      callBridge: {
        name: 'Call Bridge Partnership',
        desc: '2v2 Team or 4P Solo trick-taking with permanent Spades (♠) trump. Fulfill your bid for up to 2.2x.',
        tutorial: {
          steps: [
            'Choose 2v2 Partnership (combined team bid) or 4P Solo and call your expected tricks.',
            'Follow the led suit and beat the highest card on the trick when able.',
            'Void in the led suit? Cut the trick with a permanent Spade (♠) trump.',
            'Fulfill your team or solo bid without going set to win the 2.2x payout.'
          ],
          tip: 'In 2v2 mode, dump low off-suit cards whenever your partner is already winning the trick.'
        }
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
      gatewayCard: 'Bank / Card',
      tutorialToggleDeposit: 'How to Deposit?',
      tutorialToggleWithdraw: 'How to Withdraw?',
      tutorialHide: 'Hide Tutorial',
      watchDepositReel: 'Watch Deposit Tutorial Reel',
      watchWithdrawReel: 'Watch Withdraw Tutorial Reel',
      depositReelTitle: 'Deposit Guide',
      withdrawReelTitle: 'Withdraw Guide',
      depositTutorial: {
        steps: [
          'Pick bKash, Nagad, Rocket, or Bank/Card and copy the verified merchant number.',
          'Open your mobile wallet app, complete "Send Money / Cash In", and copy the TrxID.',
          'Enter the deposit amount (৳), your sender number, and the exact TrxID into the form.',
          'Tap "Submit Deposit Request"—your wallet balance updates as soon as verification completes.'
        ],
        tip: 'Double-check your TrxID and sender number so finance verification approves without delay.'
      },
      withdrawTutorial: {
        steps: [
          'Switch to "Fast Withdraw" and select bKash, Nagad, Rocket, or Bank/Card.',
          'Enter your withdrawal amount (৳) or pick a quick preset amount within your balance.',
          'Provide your receiving 11-digit wallet number and enter your 6-digit 2FA code if enabled.',
          'Tap "Request Fast Withdrawal"—funds lock safely while processing and settle to your account.'
        ],
        tip: 'Bind your payout numbers and enable 2FA in Profile & Security for faster, protected withdrawals.'
      }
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
      receiptTitle: 'Transaction Receipt Details',
      searchPlaceholder: 'Search by Transaction ID or type...'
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
    referral: {
      title: 'Refer-a-Friend & Earn Rewards',
      subtitle: 'Share your personal referral code or invite link—you earn ৳50 and your friend gets ৳25 instantly.',
      yourCodeLabel: 'Your Referral Code',
      inviteLinkLabel: 'Your Invite Link',
      copyCode: 'Copy Code',
      copyLink: 'Copy Invite Link',
      shareBtn: 'Share Link',
      friendsInvited: 'Friends Invited',
      referralEarned: 'Total Referral Earned',
      rewardSplit: 'Reward Split',
      rewardSplitDesc: 'You ৳50 · Friend ৳25',
      redeemTitle: 'Apply a Friend’s Referral Code',
      redeemSubtitle: 'Invited by a friend? Enter their referral code once to unlock an instant ৳25 wallet bonus.',
      redeemPlaceholder: 'e.g. KPA1B2C3',
      redeemBtn: 'Apply Code & Claim ৳25',
      redeeming: 'Applying...',
      redeemedTitle: 'Referral Bonus Claimed',
      redeemedDesc: 'You redeemed a friend’s referral code and received your ৳25 welcome bonus.',
      historyTitle: 'Invited Friends History',
      noHistory: 'No friends have redeemed your referral code yet. Share your link to start earning!',
      colFriend: 'Friend',
      colBonus: 'Your Bonus',
      colDate: 'Date',
      colStatus: 'Status'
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
        publicPanel: 'Public Panel',
        notifications: 'Send Alerts',
        support: 'Support Queue',
        roles: 'Roles & Permissions',
        settings: 'Gateway Config'
      },
      adminCommissionRecipientUid: 'Admin Commission Recipient UID / ID',
      setMyId: 'Set My ID',
      sync: {
        lastUpdated: 'Last updated',
        waiting: 'Syncing...',
        refresh: 'Refresh',
        refreshing: 'Syncing...',
        autoOn: 'Auto',
        autoOff: 'Auto Off',
        autoTooltipOn: 'Auto-refresh enabled (every 30s) — click to pause',
        autoTooltipOff: 'Auto-refresh paused — click to enable 30s sync',
        manualTooltip: 'Sync analytics & system settings from server now',
        syncedToast: 'Analytics & system settings synced from server!',
        syncErrorToast: 'Sync failed. Please check your connection and try again.',
        offlineNotice: 'Offline — live sync paused'
      }
    }
  }
};

export function useT(lang: Language) {
  return translations[lang];
}
