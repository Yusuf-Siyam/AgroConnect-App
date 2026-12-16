import type { Locale } from '../types/locale';

/**
 * Small, general offline reference library. No crop-specific prescriptions,
 * chemical names, dosages or percentages. All entries await agriculture-expert
 * review before production release.
 */
export type OfflineGuide = {
  id: string;
  locale: Locale;
  title: string;
  body: string;
  expertReview: 'pending';
};

export const OFFLINE_GUIDES: readonly OfflineGuide[] = [
  {
    id: 'soil-care',
    locale: 'bn',
    title: 'মাটির যত্নের মূল কথা',
    body:
      'স্বাস্থ্যকর মাটি পানি ধরে রাখে ও শিকড়কে স্থিতিশীল রাখে। জমিতে অর্গানিক পদার্থ যোগ করুন, মাটি কমে যাওয়া রোধ করুন এবং চাষের আগে মাটির অবস্থা পর্যবেক্ষণ করুন। নির্দিষ্ট সার বা মাত্রার পরামর্শের জন্য স্থানীয় কৃষি সম্প্রসারণ অফিসারের সাথে যোগাযোগ করুন।',
    expertReview: 'pending',
  },
  {
    id: 'soil-care',
    locale: 'en',
    title: 'Soil care basics',
    body:
      'Healthy soil holds water and supports steady root growth. Add organic matter where available, avoid unnecessary disturbance and observe soil condition before each season. Ask a local agriculture extension officer for any crop-specific nutrient guidance.',
    expertReview: 'pending',
  },
  {
    id: 'watering',
    locale: 'bn',
    title: 'পানি ব্যবস্থাপনার মূল কথা',
    body:
      'মাটির আর্দ্রতা পরীক্ষা করে পানি দিন। ভোরে বা সন্ধ্যায় পানি দিলে বাষ্পীভবন কম হয়। নিষ্কাশন চেক করুন যাতে শিকড় দীর্ঘক্ষণ পানিতে না থাকে। আবহাওয়া ও ফসলের প্রয়োজন অনুযায়ী স্থানীয় পরামর্শ নিন।',
    expertReview: 'pending',
  },
  {
    id: 'watering',
    locale: 'en',
    title: 'Water management basics',
    body:
      'Check the soil before watering and avoid both waterlogging and dry spells. Water early or late in the day where possible, and make sure drainage routes stay clear. Follow local advice for the needs of your crop and current weather.',
    expertReview: 'pending',
  },
  {
    id: 'harvest-handling',
    locale: 'bn',
    title: 'নিরাপদ ফসল তোলা ও রাখা',
    body:
      'পরিষ্কার হাত ও যন্ত্রপাতি ব্যবহার করুন, ক্ষতিগ্রস্ত ফসল আলাদা করুন এবং পরিবহনের আগে ভালোভাবে শুকানো ও ছায়াঘেরা স্থানে রাখুন। পচন বা ছাঁচ দেখা দিলে ওই ব্যাচ বিক্রি না করে স্থানীয় কর্মকর্তার পরামর্শ নিন।',
    expertReview: 'pending',
  },
  {
    id: 'harvest-handling',
    locale: 'en',
    title: 'Safe harvest handling',
    body:
      'Use clean hands and equipment, separate damaged produce and keep harvests dry and shaded before transport. If you see rot or mould, do not sell that batch; ask a local agriculture officer what to do.',
    expertReview: 'pending',
  },
  {
    id: 'when-to-ask',
    locale: 'bn',
    title: 'কখন বিশেষজ্ঞের পরামর্শ নেবেন',
    body:
      'অস্বাভাবিক লক্ষণ দেখা দিলে, ফসল হঠাৎ শুকিয়ে গেলে বা সমস্যা ছড়ালে স্থানীয় কৃষি সম্প্রসারণ অফিসারের সাথে দেখা করুন। ছবি ও জমির তথ্য সঙ্গে নিন। কোনো রাসায়নিক বা মাত্রা আপনার নিজে ঠিক করবেন না; পরামর্শ নিশ্চিত হওয়ার আগে কাজ করবেন না।',
    expertReview: 'pending',
  },
  {
    id: 'when-to-ask',
    locale: 'en',
    title: 'When to ask an expert',
    body:
      'Visit a local agriculture extension officer if symptoms are unusual, plants wilt suddenly or a problem spreads. Bring photos and basic field notes. Do not choose chemicals or doses yourself; wait for confirmed local advice before acting.',
    expertReview: 'pending',
  },
];

/** English is a complete fallback while the Bangla corpus is being reviewed. */
export function guidesForLocale(locale: Locale): OfflineGuide[] {
  const matching = OFFLINE_GUIDES.filter((guide) => guide.locale === locale);
  if (matching.length > 0) return matching;
  return OFFLINE_GUIDES.filter((guide) => guide.locale === 'en');
}
