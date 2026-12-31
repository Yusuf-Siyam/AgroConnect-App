import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useTranslation } from '@/i18n';
import { fontFamilies } from '@/theme';

type SeasonKey = 'summer' | 'rainy' | 'autumn' | 'lateAutumn' | 'winter' | 'spring';
type MonthKey =
  | 'boishakh'
  | 'joishtho'
  | 'asharh'
  | 'srabon'
  | 'bhadro'
  | 'ashwin'
  | 'kartik'
  | 'ogrohayon'
  | 'poush'
  | 'magh'
  | 'falgun'
  | 'choitro';

type BanglaMonth = { key: MonthKey; season: SeasonKey; startMonth: number; startDay: number };

// Month starts: বৈশাখ 14 Apr, জ্যৈষ্ঠ 15 May, আষাঢ় 15 Jun, শ্রাবণ 16 Jul, ভাদ্র 16 Aug,
// আশ্বিন 16 Sep, কার্তিক 17 Oct, অগ্রহায়ণ 16 Nov, পৌষ 16 Dec, মাঘ 15 Jan, ফাল্গুন 14 Feb, চৈত্র 15 Mar.
// Seasons: two consecutive months starting with গ্রীষ্ম (Summer) at বৈশাখ.
const MONTHS: BanglaMonth[] = [
  { key: 'boishakh', season: 'summer', startMonth: 4, startDay: 14 },
  { key: 'joishtho', season: 'summer', startMonth: 5, startDay: 15 },
  { key: 'asharh', season: 'rainy', startMonth: 6, startDay: 15 },
  { key: 'srabon', season: 'rainy', startMonth: 7, startDay: 16 },
  { key: 'bhadro', season: 'autumn', startMonth: 8, startDay: 16 },
  { key: 'ashwin', season: 'autumn', startMonth: 9, startDay: 16 },
  { key: 'kartik', season: 'lateAutumn', startMonth: 10, startDay: 17 },
  { key: 'ogrohayon', season: 'lateAutumn', startMonth: 11, startDay: 16 },
  { key: 'poush', season: 'winter', startMonth: 12, startDay: 16 },
  { key: 'magh', season: 'winter', startMonth: 1, startDay: 15 },
  { key: 'falgun', season: 'spring', startMonth: 2, startDay: 14 },
  { key: 'choitro', season: 'spring', startMonth: 3, startDay: 15 },
];

function getBanglaMonth(date: Date): BanglaMonth {
  const m = date.getMonth() + 1; // 1-12
  const d = date.getDate();
  // Find the latest month start <= current date.
  let current = MONTHS[0];
  for (const month of MONTHS) {
    const afterStart = m > month.startMonth || (m === month.startMonth && d >= month.startDay);
    // Handle months later in Gregorian year; we need the most recent start.
    if (afterStart) current = month;
  }
  // Edge case: Jan 1-14 is before Magh starts? Magh starts Jan 15, so before that it's Poush (Dec 16).
  const magh = MONTHS.find((x) => x.key === 'magh')!;
  const beforeMagh = m === 1 && d < magh.startDay;
  if (beforeMagh) return MONTHS.find((x) => x.key === 'poush')!;
  // For Feb before Falgun, Mar before Choitro etc. the loop already picked the previous-start month in same year,
  // but since MONTHS is in calendar order starting at Boishakh (Apr), months Jan-Mar appear at end.
  // If we haven't matched a Jan-Mar month start, fall back to last matched from Apr-Dec or Poush.
  const inJanMar = m <= 3;
  if (inJanMar) {
    // check Jan-Mar months explicitly
    const janMar = MONTHS.filter((x) => x.startMonth <= 3);
    let picked = MONTHS.find((x) => x.key === 'poush')!;
    for (const month of janMar) {
      const afterStart = m > month.startMonth || (m === month.startMonth && d >= month.startDay);
      if (afterStart) picked = month;
    }
    return picked;
  }
  return current;
}

export function SeasonChip({
  tone = 'light',
  className = '',
}: {
  tone?: 'light' | 'neel';
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const now = new Date();
  const month = getBanglaMonth(now);
  const monthLabel = t(`season.month.${month.key}` as any);
  const seasonLabel = t(`season.${month.season}` as any);
  const text = locale === 'bn' ? `${monthLabel}, ${seasonLabel}` : `${monthLabel} · ${seasonLabel}`;

  const dark = tone === 'neel';
  return (
    <View
      className={`self-start rounded-full px-3 py-1.5 ${dark ? 'bg-white/10 border border-white/15' : 'bg-[var(--thread-tint,#E3F1E9)] border border-line'} ${className}`}
    >
      <AppText
        variant="caption"
        style={{
          fontFamily: fontFamilies.hind.medium,
          fontSize: 13,
          lineHeight: 20,
          color: dark ? '#E8ECF7' : '#17224D',
        }}
      >
        {text}
      </AppText>
    </View>
  );
}
