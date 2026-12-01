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
        desc: 'ডিলারের বিরুদ্ধে কৌশলগত ২১ পয়েন্টের কার্ড গেম। জিতলে ২x এবং ন্যাচারাল ২১-এ ২.৫x পেআউট।',
        tutorial: {
          steps: [
            'স্টেক নির্বাচন করে "Deal Cards" বাটনে ক্লিক করুন—আপনি ও ডিলার ২টি করে কার্ড পাবেন।',
            'মোট পয়েন্ট ২১-এর কাছাকাছি রাখতে "Hit" দিয়ে নতুন কার্ড নিন অথবা "Stand" দিয়ে থামুন।',
            'Ace (A) ১ বা ১১ পয়েন্ট, J/Q/K ১০ পয়েন্ট হিসেবে গণনা হয়; ২১ ছাড়ালে রাউন্ড হারবেন।',
            'ডিলার অন্তত ১৭ পয়েন্ট পর্যন্ত কার্ড টানবে—ডিলারের চেয়ে বেশি পয়েন্ট বা ন্যাচারাল ২১ পেলে জিতবেন।'
          ],
          tip: 'প্রথম ২ কার্ডেই ২১ হলে ২.৫x ন্যাচারাল বোনাস পাবেন; ডিলারের খোলা কার্ড ছোট (৪–৬) হলে ১৭+ এ স্ট্যান্ড করা নিরাপদ।'
        }
      },
      treasureGrid: {
        name: 'এমারেল্ড ভল্ট গ্রিড',
        desc: '৫x৫ গ্রিড থেকে বিপদ এড়িয়ে এমারেল্ড খুঁজুন। প্রতি পদক্ষেপে মাল্টিপ্লায়ার বাড়বে ও ক্যাশআউট করতে পারবেন।',
        tutorial: {
          steps: [
            'রাউন্ড শুরুর আগে গ্রিডে কতটি মাইন (বিপদ) থাকবে তা নির্বাচন করে "Start" চাপুন।',
            '৫x৫ গ্রিডের নিরাপদ ঘরে ক্লিক করে এমারেল্ড রত্ন সংগ্রহ করুন—প্রতিটি রত্নে মাল্টিপ্লায়ার বাড়বে।',
            'যেকোনো সময় "Cash Out" বাটনে ক্লিক করে বর্তমান মাল্টিপ্লায়ার অনুযায়ী পুরস্কার নিয়ে নিতে পারবেন।',
            'ভুলবশত মাইন ঘরে ক্লিক করলে রাউন্ড সাথে সাথেই শেষ হয়ে যাবে।'
          ],
          tip: 'কম মাইন নিলে ঝুঁকি কমে, আর বেশি মাইন নিলে প্রতিটি নিরাপদ ঘরে দ্রুত মাল্টিপ্লায়ার বাড়ে।'
        }
      },
      mosaic2048: {
        name: 'টাইল ২০৪৮ ক্ল্যাশ',
        desc: 'টাইল মিলিয়ে স্কোর বাড়ান। ৫১২+ স্কোরে ১.২x, ১২০০+ স্কোরে ১.৬x এবং ২৫০০+ স্কোরে ২.২x পুরস্কার।',
        tutorial: {
          steps: [
            'কিবোর্ডের Arrow কী বা অন-স্ক্রিন দিকনির্দেশক বাটন দিয়ে সব টাইল একসাথে স্লাইড করুন।',
            'সমান সংখ্যার দুটি টাইল ধাক্কা খেলে যুক্ত হয়ে দ্বিগুণ মানের টাইল ও স্কোর তৈরি করে।',
            '৫১২+ স্কোরে ১.২x, ১২০০+ স্কোরে ১.৬x এবং ২৫০০+ স্কোরে ২.২x পেআউট টায়ার আনলক হয়।',
            'টার্গেট স্কোরে পৌঁছে ক্যাশআউট করুন অথবা বোর্ডে আর কোনো চাল না থাকা পর্যন্ত খেলুন।'
          ],
          tip: 'সবচেয়ে বড় টাইলটি বোর্ডের যেকোনো এক কোণে ধরে রাখলে বড় সংখ্যা মেলানো অনেক সহজ হয়।'
        }
      },
      speedBlitz: {
        name: 'স্পিড ম্যাথ ও লজিক ব্লিটজ',
        desc: '৩০ সেকেন্ডে দ্রুত সঠিক উত্তর দিয়ে স্ট্রিক মাল্টিপ্লায়ার জিতুন। ৬০০+ স্কোরে ১.৮x এবং ১০০০+ এ ২.৫x।',
        tutorial: {
          steps: [
            '"Start" চাপলেই ৩০ সেকেন্ডের কাউন্টডাউন ও দ্রুত গাণিতিক প্রশ্ন শুরু হবে।',
            'চারটি অপশন থেকে দ্রুত সঠিক উত্তরটি বেছে নিন—প্রতি সঠিক উত্তরে স্কোর ও স্ট্রিক বাড়বে।',
            'টানা সঠিক উত্তর দিলে স্ট্রিক বোনাস যোগ হয়; ভুল উত্তরে স্ট্রিক শূন্যে নামে ও ৩০ পয়েন্ট কাটা যায়।',
            'সময় শেষে ৬০০+ স্কোরে ১.৮x এবং ১০০০+ স্কোরে ২.৫x পুরস্কার পাবেন।'
          ],
          tip: 'তাড়াহুড়োয় ভুল না করে টানা ৫টি সঠিক উত্তরের স্ট্রিক ধরে রাখলে প্রতি প্রশ্নে ১৮০ পয়েন্ট পাওয়া যায়।'
        }
      },
      memoryFlip: {
        name: 'প্যাটার্ন মেমোরি ম্যাট্রিক্স',
        desc: '৪x৪ বোর্ডের সবগুলো জোড়া দ্রুত মেলাতে পারলে ২.২x পর্যন্ত পুরস্কার। কম চালে বেশি স্কোর গড়ুন।',
        tutorial: {
          steps: [
            '"Start" ক্লিক করে ৪x৪ গ্রিডের ১৬টি কার্ডের মধ্যে ৮টি আইকন জোড়া মিলানো শুরু করুন।',
            'একবারে দুটি করে কার্ড উল্টে আইকনের অবস্থান মনে রাখুন; মিললে কার্ড দুটি খোলা থাকবে।',
            'মোট ১২ বা কম চালে সব জোড়া মেলালে ২.২x, ১৬ চালের মধ্যে ১.৬x এবং ২০ চালের মধ্যে ১.২x পাবেন।',
            'টানা জোড়া মেলালে অতিরিক্ত স্ট্রিক বোনাস স্কোর যোগ হয়।'
          ],
          tip: 'প্রথম কয়েক চালে নির্দিষ্ট সারি ধরে কার্ড দেখলে পরবর্তী জোড়াগুলো দ্রুত মেলানো যায়।'
        }
      },
      diceDuel: {
        name: 'ট্যাকটিক্যাল ডাইস ডুয়েল',
        desc: 'দুটি ছক্কার যোগফল অনুমান করুন—নিম্ন (২-৬), লাকি ৭ (৩.৫x), উচ্চ (৮-১২) বা জোড়/বিজোড় কৌশল বেছে নিন।',
        tutorial: {
          steps: [
            'দুটি ছক্কার যোগফলের জন্য ৫টি জোনের যেকোনো একটি নির্বাচন করুন: Low (২–৬), Lucky 7, High (৮–১২), Even বা Odd।',
            'প্রতিটি জোনের পাশে জয়ের সম্ভাবনা ও মাল্টিপ্লায়ার (যেমন Lucky 7-এ ৩.৫x) স্পষ্টভাবে দেখা যাবে।',
            '"Roll Dice" বাটনে ক্লিক করে দুটি ছক্কা ঘোরান।',
            'যোগফল আপনার নির্বাচিত জোনের মধ্যে পড়লে তাৎক্ষণিকভাবে পেআউট ওয়ালেটে যোগ হবে।'
          ],
          tip: 'স্থিতিশীল জয়ের জন্য Even/Odd বা Low/High, আর বড় মাল্টিপ্লায়ারের জন্য Lucky 7 বেছে নিতে পারেন।'
        }
      },
      colorReflex: {
        name: 'ক্রোমা রিফ্লেক্স স্প্রিন্ট',
        desc: '২৫ সেকেন্ডে লেখার রঙ (কালার ইঙ্ক) চিহ্নিত করুন। স্ট্রিক ধরে রেখে ৫৫০+ এ ১.৭x ও ৯০০+ এ ২.৪x জিতুন।',
        tutorial: {
          steps: [
            '"Start" চাপার পর ২৫ সেকেন্ডের মধ্যে স্ক্রিনে রঙের নাম ভিন্ন রঙের কালিতে দেখা যাবে।',
            'শব্দটি কী লেখা আছে তা নয়—লেখাটি কোন রঙের কালিতে (Ink Color) আছে সেই বাটনে ক্লিক করুন।',
            'সঠিক উত্তরে স্ট্রিক ও পয়েন্ট বাড়বে; ভুল হলে স্ট্রিক ভেঙে যাবে।',
            'সময় শেষে ৫৫০+ স্কোরে ১.৭x এবং ৯০০+ স্কোরে ২.৪x পেআউট পাবেন।'
          ],
          tip: 'শব্দ পড়ার বদলে শুধু বর্ণের রঙের দিকে ফোকাস করলে ভুল হওয়ার ঝুঁকি কমে।'
        }
      },
      ludoArena: {
        name: 'রয়্যাল লুডু ক্লাসিক',
        desc: 'ক্লাসিক ১৫x১৫ লুডু বোর্ডে বট প্রতিপক্ষের বিরুদ্ধে গুটি চালান, বিপক্ষের গুটি কাটুন এবং জিতলে ২.২x–২.৮x পেআউট পান।',
        tutorial: {
          steps: [
            '২-গুটি (২.২x) অথবা ৪-গুটি (২.৮x) মোড বেছে নিয়ে "Start" চাপুন।',
            'বেজ থেকে গুটি বের করতে ছক্কায় ৬ তুলুন এবং হাইলাইট করা গুটিতে ক্লিক করে এগিয়ে যান।',
            'তারকাচিহ্নিত নিরাপদ ঘর ছাড়া অন্য ঘরে বটের গুটির ওপর পড়লে সেটি কেটে বেজে ফেরত পাঠাতে ও বোনাস চাল পেতে পারেন।',
            'বটের আগে নিজের সব গুটি কেন্দ্রের হোমে পৌঁছে দিতে পারলেই ম্যাচ জিতবেন।'
          ],
          tip: 'তারকাচিহ্নিত নিরাপদ ঘরে গুটি রাখলে প্রতিপক্ষের কাটার ভয় থাকে না।'
        }
      },
      sholoGuti: {
        name: '১৬ গুটি (ষোল গুটি) স্ট্র্যাটেজি',
        desc: 'বাংলার ঐতিহ্যবাহী ৩৭-পয়েন্টের ১৬ গুটি বোর্ড। চেইন জাম্পে প্রতিপক্ষের গুটি খেয়ে জিতলে ২.৪x পুরস্কার।',
        tutorial: {
          steps: [
            'বোর্ডের নিচের ১৬টি সবুজ গুটি আপনার; একটি গুটি সিলেক্ট করে রেখা বরাবর পাশের খালি বিন্দুতে সরান।',
            'প্রতিপক্ষের গুটির ঠিক পরের বিন্দু খালি থাকলে সরাসরি লাফ (Jump) দিয়ে গুটিটি কেটে ফেলতে পারবেন।',
            'একটি গুটি দিয়ে পরপর একাধিক কাটার সুযোগ থাকলে এক চালেই চেইন জাম্প চালিয়ে যান।',
            'প্রতিপক্ষের সব গুটি শেষ করলে বা তাদের কোনো বৈধ চাল না থাকলে আপনি ২.৪x পুরস্কার জিতবেন।'
          ],
          tip: 'কেন্দ্রের ৫x৫ গ্রিডের নিয়ন্ত্রণ ধরে রাখলে একাধিক দিকে চেইন জাম্পের সুযোগ তৈরি হয়।'
        }
      },
      carromClash: {
        name: 'ক্যারম স্ট্রাইক ক্ল্যাশ',
        desc: 'রিয়েল ফিজিক্স ক্যারম বোর্ডে স্ট্রাইকার দিয়ে সাদা গুটি ও কুইন পকেট করুন। ম্যাচ জিতলে ২.৩x পেআউট।',
        tutorial: {
          steps: [
            'প্রতিটি চালে ২০ সেকেন্ড সময় পাবেন—বেজলাইনে স্লাইডার বা বোর্ডে ক্লিক করে স্ট্রাইকারের অবস্থান ঠিক করুন।',
            'বোর্ডে স্ট্রাইকার টেনে (Drag) অথবা নিচের কোণ ও পাওয়ার কন্ট্রোল দিয়ে লক্ষ্য ও শক্তি নির্ধারণ করে শট নিন।',
            'আপনার লক্ষ্য সব সাদা গুটি পকেট করা; লাল কুইন পকেট করলে পরের বা একই শটে একটি সাদা গুটি দিয়ে কভার করতে হবে।',
            'বটের সব কালো গুটি শেষ হওয়ার আগেই সব সাদা গুটি ও কভার করা কুইন পকেট করলে ২.৩x জয়।'
          ],
          tip: 'একটি সাদা গুটি পকেট করলে বোনাস শট পাওয়া যায়—কুইন পকেট করার আগে সহজ সাদা গুটি কাছে রাখুন।'
        }
      },
      snakesLadders: {
        name: 'সাপ-লুডু স্প্রিন্ট (১–১০০)',
        desc: 'মই বেয়ে দ্রুত উপরে উঠুন আর সাপ এড়িয়ে সবার আগে ১০০ ঘরে পৌঁছান। জিতলে ২.০x পেআউট।',
        tutorial: {
          steps: [
            'আপনার চালে "Roll Dice" ক্লিক করে ছক্কার সংখ্যা অনুযায়ী বোর্ডে এগিয়ে যান।',
            'মইয়ের গোড়ার ঘরে পৌঁছালে স্বয়ংক্রিয়ভাবে মইয়ের শীর্ষের ঘরে উঠে যাবেন।',
            'সাপের মাথায় পড়লে লেজ বরাবর নিচের ঘরে নেমে যাবেন—সতর্ক থাকুন!',
            'বট প্রতিপক্ষের আগে ঠিক ১০০ নম্বর ঘরে পৌঁছাতে পারলে ২.০x পেআউট জিতবেন।'
          ],
          tip: '১০০ ঘরের কাছাকাছি পৌঁছালে বাকি দূরত্বের সমান বা তার কম সংখ্যা উঠলেই এগোনো যায়।'
        }
      },
      rummy: {
        name: 'রামি রয়্যাল (১৩ কার্ড)',
        desc: 'পিওর সিকোয়েন্স ও সেট সাজিয়ে সবার আগে ডিক্লেয়ার করুন। কম পয়েন্টের ডেডউড রেখে ২.৪x পর্যন্ত জিতুন।',
        tutorial: {
          steps: [
            'আপনার চালে খোলা ডিসকার্ড স্তূপ বা বদ্ধ ডেক থেকে ১টি কার্ড টানুন।',
            'কার্ডগুলো ৩+ কার্ডের পিওর/ইমপিওর সিকোয়েন্স বা একই নম্বরের সেটে (Meld) সাজান।',
            'হাতের অপ্রয়োজনীয় ১টি বড় পয়েন্টের কার্ড ডিসকার্ড করুন যাতে ডেডউড কমে।',
            'সকল কার্ড বৈধ সেট/সিকোয়েন্সে (অন্তত ১টি পিওর সিকোয়েন্সসহ) মিলে গেলে "Declare" চাপুন।'
          ],
          tip: 'প্রথমে একই স্যুটের ধারাবাহিক ৩টি কার্ড দিয়ে পিওর সিকোয়েন্স তৈরি করলে ডেডউড ঝুঁকি শূন্যে নামে।'
        }
      },
      teenPatti: {
        name: 'তিন পাত্তি রয়্যাল',
        desc: 'ক্লাসিক ৩-কার্ড ফ্ল্যাশ, ট্রেইল ও সিকোয়েন্স শোডাউন। Blind বা Seen চালে পট জিতে ২.৫x পর্যন্ত পান।',
        tutorial: {
          steps: [
            'রাউন্ড শুরুতে প্রতিটি খেলোয়াড়ের হাতে ৩টি মুখ-ঢাকা কার্ড দেওয়া হয় এবং বুট পট জমা হয়।',
            'কার্ড না দেখে "Blind" চাল দিতে পারেন অথবা "See Cards" চেপে কার্ড দেখে "Chaal" খেলতে পারেন।',
            'শক্তিশালী হ্যান্ড (Trail > Pure Sequence > Sequence > Color > Pair > High) তৈরি হলে পট বাড়ান।',
            'প্রতিপক্ষ প্যাক করলে বা "Show" ডেকে সেরা ৩-কার্ড হাতে জিতে পুরো পট সংগ্রহ করুন।'
          ],
          tip: 'দুর্বল হাতে প্যাক করে বড় ক্ষতি এড়ান, আর পিওর সিকোয়েন্স বা ট্রেইল পেলে আত্মবিশ্বাসী চাল দিন।'
        }
      },
      hazari: {
        name: 'হাজারী (৯ তাস শোডাউন)',
        desc: '৯টি কার্ডকে ৩টি ৩-কার্ডের শক্তিশালী সেটে সাজান এবং প্রতিটি রাউন্ডে প্রতিপক্ষকে হারিয়ে ২.৪x পর্যন্ত জিতুন।',
        tutorial: {
          steps: [
            'শুরুতে ৯টি কার্ড পাবেন—সেগুলোকে ক্রমানুসারে Strongest (Top), Medium ও Lowest ৩টি সেটে সাজান।',
            'টিন পাত্তি র‍্যাংক (Troy > Color Run > Run > Color > Pair > Indi) অনুযায়ী প্রতিটি সেটের মান নির্ধারিত হয়।',
            '"Submit Sets" চেপে পরপর ৩ রাউন্ডে প্রতিপক্ষের সংশ্লিষ্ট সেটের সাথে তুলনা করুন।',
            'তিন রাউন্ড মিলিয়ে সর্বাধিক কার্ড পয়েন্ট (A/K/Q/J/10 = ১০, ৯–২ = ৫) অর্জনকারী জয়ী হন।'
          ],
          tip: '৩টি সেটে ভারসাম্য রাখুন—কেবল ১টি সেট খুব শক্তিশালী করার বদলে অন্তত ২টি সেট জেতার কৌশল নিন।'
        }
      },
      twentyNine: {
        name: '২৯ তাস (২v২ পার্টনারশিপ)',
        desc: 'পার্টনারের সাথে মিলে বিড জিতুন, গোপন ট্রাম্প নির্ধারণ করুন এবং J(৩)-9(২)-A(১)-10(১) পয়েন্ট সংগ্রহ করে ২.১x জিতুন।',
        tutorial: {
          steps: [
            '৪ জন মিলে ২v২ পার্টনারশিপ (আপনি ও বিপরীত সিটের পার্টনার বনাম অপর ২ জন)।',
            '১৬ থেকে ২৮ পর্যন্ত বিড করুন—সর্বোচ্চ বিডার গোপন ট্রাম্প (Trump) স্যুট নির্বাচন করবেন।',
            'চলাকালীন স্যুটের কার্ড ফলো করুন; ওই স্যুট না থাকলে হিডেন ট্রাম্প প্রকাশ করে হাত কাটতে পারবেন।',
            'মোট ২৯ পয়েন্টের মধ্যে বিড পূরণ করলেই পার্টনারশিপ টিম ম্যাচ ও ২.১x পেআউট জিতবে।'
          ],
          tip: 'হাতে একাধিক গোলাম (J = ৩ পয়েন্ট) ও নয় (৯ = ২ পয়েন্ট) থাকলে ওই স্যুটে সাহসী বিড নিন।'
        }
      },
      callBridge: {
        name: 'কল ব্রিজ পার্টনারশিপ',
        desc: '২v২ পার্টনারশিপ অথবা ৪ প্লেয়ার সোলো মোডে কল (Bid) পূরণ করুন—♠ (Spades) স্থায়ী ট্রাম্প! জিতলে ২.২x পর্যন্ত।',
        tutorial: {
          steps: [
            'রাউন্ডের শুরুতে ২v২ পার্টনারশিপ বা ৪-প্লেয়ার সোলো মোড বেছে নিয়ে আপনার কলের (Bid) সংখ্যা দিন।',
            'পার্টনারশিপ মোডে আপনার ও পার্টনারের কলের যোগফল এবং জেতা হাতের যোগফল একসাথে গণনা হয়।',
            'চলমান স্যুটের বড় কার্ড দিয়ে জিততে হবে; স্যুট না থাকলে ♠ (Spades) ট্রাম্প দিয়ে হাত কাটুন।',
            'নির্ধারিত কল সফলভাবে পূরণ করে সর্বোচ্চ স্কোর অর্জন করলেই ২.২x পেআউট পাবেন।'
          ],
          tip: 'পার্টনার যদি হাত জিততে চলে, ছোট কার্ড দিয়ে পার্টনারের হাত নিরাপদ রাখুন এবং নিজের ট্রাম্প বাঁচান।'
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
            'Pick your stake and click Deal to receive 2 cards while the dealer reveals 1 card.',
            'Choose Hit to draw another card toward 21, or Stand to lock in your current total.',
            'Aces count as 11 or 1 and face cards (J, Q, K) count as 10; going over 21 busts immediately.',
            'The dealer draws until reaching at least 17—beat the dealer total or hit Natural 21 to win.'
          ],
          tip: 'A two-card 21 pays 2.5x; standing on 17+ when the dealer shows 4–6 reduces bust risk.'
        }
      },
      treasureGrid: {
        name: 'Emerald Vault Grid',
        desc: 'Uncover emerald crystals across a 5x5 tactical grid. Cash out anytime before hitting a hazard.',
        tutorial: {
          steps: [
            'Choose how many hidden mines to place on the 5x5 grid and press Start.',
            'Click tiles to uncover emerald crystals—each safe crystal raises your payout multiplier.',
            'Press Cash Out after any safe pick to lock in your current multiplier payout immediately.',
            'Uncovering a hidden mine ends the round and forfeits the stake.'
          ],
          tip: 'Fewer mines give steadier streaks, while more mines boost the multiplier per tile faster.'
        }
      },
      mosaic2048: {
        name: 'Tile 2048 Clash',
        desc: 'Merge numbered ceramic tiles strategically. Score 512+ for 1.2x, 1200+ for 1.6x, 2500+ for 2.2x.',
        tutorial: {
          steps: [
            'Slide all tiles across the 4x4 board using arrow keys or the directional buttons.',
            'Matching tiles that collide merge into double their value and add to your score.',
            'Reach payout tiers at 512+ (1.2x), 1200+ (1.6x), and 2500+ (2.2x).',
            'Cash out once you pass a target tier or keep merging until no valid moves remain.'
          ],
          tip: 'Anchor your highest tile in one corner and build descending values along that edge.'
        }
      },
      speedBlitz: {
        name: 'Speed Math & Logic Blitz',
        desc: 'Solve rapid arithmetic challenges in 30 seconds. Score 600+ for 1.8x and 1000+ for 2.5x.',
        tutorial: {
          steps: [
            'Press Start to launch the 30-second countdown and rapid arithmetic prompts.',
            'Select the correct answer from the 4 choices—correct picks build your streak bonus.',
            'Wrong answers reset your streak to zero and deduct 30 points from your score.',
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
            'Click Start to begin uncovering the 16 face-down tiles containing 8 matching pairs.',
            'Flip two tiles per move; matching symbols stay open and add consecutive streak points.',
            'Clear the entire board in 12 moves or fewer for 2.2x, 16 or fewer for 1.6x, or 20 or fewer for 1.2x.',
            'Mismatched tiles flip back briefly so you can memorize their coordinates.'
          ],
          tip: 'Open tiles systematically row by row on your first turns to map out pairs quickly.'
        }
      },
      diceDuel: {
        name: 'Tactical Dice Duel',
        desc: 'Pick a target zone on twin dice—Low (2–6), Lucky 7 (3.5x), High (8–12), or Parity—and roll for instant payouts.',
        tutorial: {
          steps: [
            'Select one of the 5 target zones: Low (2–6), Lucky 7, High (8–12), Even, or Odd.',
            'Review the win probability and multiplier shown on each zone (up to 3.5x on Lucky 7).',
            'Click Roll Dice to throw the pair of six-sided dice.',
            'If the combined sum matches your chosen zone, your payout settles immediately.'
          ],
          tip: 'Low, High, Even, and Odd offer steady hit rates, while Lucky 7 targets high-multiplier swings.'
        }
      },
      colorReflex: {
        name: 'Chroma Reflex Sprint',
        desc: 'Identify the true ink color under Stroop interference in 25 seconds. Score 550+ for 1.7x or 900+ for 2.4x.',
        tutorial: {
          steps: [
            'Press Start to begin the 25-second Stroop reflex challenge.',
            'Ignore what the word spells—click the button matching the ink color of the displayed text.',
            'Each correct match extends your streak and increases points earned per click.',
            'Finish with 550+ points for 1.7x or 900+ points for 2.4x payout.'
          ],
          tip: 'Focus on the color hue rather than reading the letters to maintain an unbroken streak.'
        }
      },
      ludoArena: {
        name: 'Royal Ludo Classic',
        desc: 'Race your tokens around the classic 15x15 Ludo board against the tactical bot, capture rivals, and earn 2.2x–2.8x payout.',
        tutorial: {
          steps: [
            'Choose 2-Token (2.2x) or 4-Token (2.8x) mode and press Start.',
            'Roll a 6 to deploy a token from your yard, then click any highlighted token to advance.',
            'Landing on a rival token outside star-marked safe squares sends it back and grants a bonus roll.',
            'Move all of your tokens into the center home triangle before the bot to win.'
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
            'When another capture is available from the landing spot, continue chaining jumps in the same turn.',
            'Eliminate all rival beads or block every opponent move to win the 2.4x payout.'
          ],
          tip: 'Control the center 5x5 intersections early to open multi-directional chain captures.'
        }
      },
      carromClash: {
        name: 'Carrom Strike Clash',
        desc: 'Aim and strike across a real-physics Carrom board. Pocket all your white carrom men and cover the Queen for 2.3x payout.',
        tutorial: {
          steps: [
            'Position your striker along the bottom baseline within your 20-second shot timer.',
            'Drag back on the board (or adjust angle and power sliders) and release to strike.',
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
            'Click Roll Dice on your turn to advance along the numbered 1–100 path.',
            'Land at the base of a wooden ladder to climb straight up to its top square.',
            'Avoid serpent heads—landing on one slides your token down to its tail.',
            'Reach square 100 ahead of the bot opponent to claim the 2.0x payout.'
          ],
          tip: 'Near square 100, you need the exact roll or less to land cleanly—plan around the snake on 99.'
        }
      },
      rummy: {
        name: '13-Card Rummy Royal',
        desc: 'Form pure sequences and matching sets to declare first and beat rivals for up to 2.4x payout.',
        tutorial: {
          steps: [
            'Draw one card each turn from either the closed stock or open discard pile.',
            'Arrange your cards into Pure Sequences, Impure Sequences, and 3/4-of-a-kind Sets.',
            'Discard high deadwood cards you cannot meld to keep your penalty score minimal.',
            'With at least one Pure Sequence and valid melds, hit Declare before rivals do.'
          ],
          tip: 'Lock in a same-suit 3-card Pure Sequence first—it protects your score even if someone declares.'
        }
      },
      teenPatti: {
        name: 'Teen Patti Royal',
        desc: 'Classic 3-card showdown with Blind & Seen Chaal betting rounds. Beat the table pot for up to 2.5x payout.',
        tutorial: {
          steps: [
            'Everyone antes 1 unit into the pot and receives 3 face-down cards.',
            'Play Blind at half stake or tap See Cards to view your hand and play Chaal.',
            'Raise pressure with strong hands (Trail > Pure Sequence > Sequence > Color > Pair).',
            'Win the table pot when rivals Pack or by holding the strongest hand at Showdown.'
          ],
          tip: 'Fold weak off-suit hands early to save chips and press hard when holding Color or higher.'
        }
      },
      hazari: {
        name: 'Hazari 9-Card Showdown',
        desc: 'Split 9 dealt cards into 3 ordered 3-card hands and outscore rivals across 3 rounds for up to 2.4x payout.',
        tutorial: {
          steps: [
            'Sort your 9 cards into three 3-card trios ranked from strongest to weakest.',
            'Hand strength follows Teen Patti tiers (Troy > Color Run > Run > Color > Pair > High).',
            'Submit your sets and compare trio-by-trio across 3 showdown rounds.',
            'Win round comparisons to collect Hazari card points (A/K/Q/J/10 = 10, 9–2 = 5).'
          ],
          tip: 'Balance at least two solid trios instead of stacking one unbeatable hand and losing two.'
        }
      },
      twentyNine: {
        name: '29 Card Partnership (2v2)',
        desc: 'Team up across the table, win the hidden-trump bid, and capture 29 deck points (J=3, 9=2, A=1, 10=1) for 2.1x.',
        tutorial: {
          steps: [
            'Play 2v2 Partnership: You & Partner (across table) vs East & West rivals.',
            'Bid 16–28 in the auction; the highest bidder secretly sets the hidden Trump suit.',
            'Follow led suit whenever possible; reveal the hidden Trump only when void in suit.',
            'Meet or exceed your team contract (out of 29 total points) to win the 2.1x payout.'
          ],
          tip: 'Count Jacks (3 pts) and Nines (2 pts) carefully—together they make up 20 of the 29 points.'
        }
      },
      callBridge: {
        name: 'Call Bridge Partnership',
        desc: 'Play 2v2 Partnership or 4P Solo trick-taking with permanent Spades (♠) trump. Fulfill your bid for up to 2.2x.',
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
