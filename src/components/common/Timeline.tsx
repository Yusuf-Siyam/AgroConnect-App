import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useTranslation } from '@/i18n';
import { formatDateTime } from '@/utils/units';

export type TimelineEntry = {
  id: string;
  label: string;
  date?: string;
  detail?: string;
};

/** Read-only ordered history with business-timezone timestamps. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const { t, locale } = useTranslation();

  return (
    <View className="gap-3" accessibilityRole="none">
      {entries.map((entry, index) => (
        <View key={entry.id} className="flex-row gap-3" accessibilityRole="none">
          <View className="items-center">
            <View className={`h-3 w-3 rounded-full ${index === 0 ? 'bg-primary' : 'bg-line'}`} />
            {index < entries.length - 1 ? <View className="w-px flex-1 bg-line" /> : null}
          </View>
          <View className="flex-1 gap-1 pb-2">
            <AppText variant="label">{entry.label}</AppText>
            {entry.detail ? <AppText variant="caption">{entry.detail}</AppText> : null}
            {entry.date ? (
              <AppText variant="caption">
                {formatDateTime(entry.date, locale) || t('common.notAvailable')}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
