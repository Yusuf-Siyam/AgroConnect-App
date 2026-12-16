import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { guidesForLocale } from '@/constants/guides';
import { useTranslation } from '@/i18n';

export default function OfflineGuidesScreen() {
  const { t, locale } = useTranslation();
  const guides = useQuery({
    queryKey: ['guides', locale],
    queryFn: () => guidesForLocale(locale),
    staleTime: Infinity,
  });
  const entries = guides.data ?? guidesForLocale(locale);

  return (
    <FarmerPage title={t('offline.guides.title')} subtitle={t('offline.guides.subtitle')}>
      <View className="gap-4">
        <Card className="border-warning/30 bg-warning-soft gap-1">
          <AppText variant="label" className="text-warning">
            {t('offline.guides.reviewTitle')}
          </AppText>
          <AppText variant="caption" className="text-warning">
            {t('offline.guides.reviewNotice')}
          </AppText>
        </Card>

        {guides.isPending ? <StateView state="loading" /> : null}
        {guides.isError ? (
          <StateView
            state="error"
            message={t('error.generic')}
            onRetry={() => void guides.refetch()}
          />
        ) : null}

        {entries.map((guide) => (
          <Card key={`${guide.id}-${guide.locale}`} className="gap-2">
            <AppText variant="sectionTitle">{guide.title}</AppText>
            <AppText variant="body">{guide.body}</AppText>
            <AppText variant="caption" className="text-muted">
              {t('offline.guides.reviewPending')}
            </AppText>
          </Card>
        ))}
      </View>
    </FarmerPage>
  );
}
