import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listHarvestRecords } from '@/features/farmer/harvestService';
import { getProductStats } from '@/features/farmer/productService';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'muted';
}) {
  const tones = {
    primary: { bg: 'bg-primary-soft', color: theme.colors.primary, text: 'text-primary-dark' },
    success: { bg: 'bg-success-soft', color: theme.colors.success, text: 'text-primary-dark' },
    warning: { bg: 'bg-warning-soft', color: theme.colors.warning, text: 'text-warning' },
    danger: { bg: 'bg-danger-soft', color: theme.colors.danger, text: 'text-danger' },
    muted: { bg: 'bg-surface-muted', color: theme.colors.muted, text: 'text-ink' },
  } as const;
  const current = tones[tone];

  return (
    <Card className="min-w-[150px] flex-1 gap-3 p-4">
      <View className="flex-row items-center justify-between gap-3">
        <View className={`h-10 w-10 items-center justify-center rounded-xl ${current.bg}`}>
          <Ionicons name={icon} size={20} color={current.color} />
        </View>
      </View>
      <View className="gap-1">
        <AppText variant="statValue" className={current.text}>
          {value}
        </AppText>
        <AppText variant="caption">{label}</AppText>
      </View>
    </Card>
  );
}

export default function FarmerDashboard() {
  const { t } = useTranslation();
  const stats = useQuery({ queryKey: ['farmer', 'product-stats'], queryFn: getProductStats });
  const harvest = useQuery({
    queryKey: ['farmer', 'harvest-records', 'dashboard'],
    queryFn: () => listHarvestRecords({ limit: 1, offset: 0 }),
  });

  return (
    <FarmerPage
      title={t('farmer.dashboard.title')}
      subtitle={t('farmer.dashboard.subtitle')}
      action={
        <Button
          label={t('farmer.dashboard.manageProducts')}
          onPress={() => router.push('/farmer/products')}
          variant="outline"
        />
      }
    >
      {stats.isPending ? <StateView state="loading" /> : null}
      {stats.isError ? (
        <StateView
          state="error"
          message={t(farmerApiErrorKey((stats.error as { code?: string }).code))}
          onRetry={() => void stats.refetch()}
        />
      ) : null}
      {stats.data ? (
        <View className="flex-row flex-wrap gap-3">
          <StatCard label={t('farmer.dashboard.totalProducts')} value={stats.data.total} icon="leaf-outline" tone="primary" />
          <StatCard label={t('farmer.dashboard.activeProducts')} value={stats.data.active} icon="checkmark-circle-outline" tone="success" />
          <StatCard label={t('farmer.dashboard.draftProducts')} value={stats.data.draft} icon="document-text-outline" tone="muted" />
          <StatCard label={t('farmer.dashboard.outOfStock')} value={stats.data.outOfStock} icon="cube-outline" tone="warning" />
          <StatCard label={t('farmer.dashboard.lowStock')} value={stats.data.lowStock} icon="warning-outline" tone="danger" />
          <StatCard label={t('farmer.dashboard.harvestRecords')} value={harvest.data?.total ?? 0} icon="calendar-outline" tone="primary" />
        </View>
      ) : null}
      {harvest.data ? (
        <Card className="flex-row flex-wrap items-center justify-between gap-3">
          <View className="gap-1">
            <AppText variant="cardTitle">{t('farmer.dashboard.harvestRecords')}</AppText>
            <AppText variant="caption">{t('farmer.dashboard.subtitle')}</AppText>
          </View>
          <Button
            label={t('farmer.dashboard.manageHarvest')}
            variant="secondary"
            onPress={() => router.push('/farmer/harvest' as Href)}
          />
        </Card>
      ) : null}
    </FarmerPage>
  );
}
