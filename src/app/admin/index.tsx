import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AdminLinkGrid, AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { getAdminOverview } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { formatDateTime, formatNumber } from '@/utils/units';

export default function AdminDashboardScreen() {
  const { t, locale } = useTranslation();
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: getAdminOverview });

  const stats = overview.data
    ? [
        { label: t('admin.overview.users'), value: overview.data.users },
        { label: t('admin.overview.products'), value: overview.data.products },
        { label: t('admin.overview.orders'), value: overview.data.orders },
        { label: t('admin.overview.openReports'), value: overview.data.openReports },
        { label: t('admin.overview.hiddenProducts'), value: overview.data.hiddenProducts },
      ]
    : [];

  return (
    <AdminPage
      title={t('admin.title')}
      subtitle={t('admin.subtitle')}
      onRefresh={() => void overview.refetch()}
      refreshing={overview.isFetching && !overview.isPending}
    >
      <Card className="gap-3 border-primary/15 bg-primary-soft">
        <AppText variant="caption" className="text-primary-dark">
          {t('dashboard.secureAdmin')}
        </AppText>
      </Card>

      {overview.isPending ? (
        <Card className="gap-3">
          <Skeleton height={28} width="55%" />
          <Skeleton height={16} />
          <Skeleton height={16} width="80%" />
        </Card>
      ) : null}
      {overview.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((overview.error as { code?: string }).code))}
          onRetry={() => void overview.refetch()}
        />
      ) : null}

      {stats.length > 0 ? (
        <Card className="gap-3">
          <AppText variant="sectionTitle">{t('admin.overview.title')}</AppText>
          <AppText variant="caption">
            {t('admin.generatedAt', {
              value: formatDateTime(overview.data!.generatedAt, locale),
            })}
          </AppText>
          <ViewStats stats={stats} locale={locale} />
        </Card>
      ) : null}

      <AppText variant="sectionTitle">{t('admin.tools')}</AppText>
      <AdminLinkGrid />
    </AdminPage>
  );
}

function ViewStats({
  stats,
  locale,
}: {
  stats: { label: string; value: number }[];
  locale: 'bn' | 'en';
}) {
  return (
    <View>
      {stats.map((stat) => (
        <View key={stat.label} className="flex-row items-center justify-between gap-3 py-1.5">
          <AppText variant="caption">{stat.label}</AppText>
          <AppText variant="label">{formatNumber(stat.value, locale)}</AppText>
        </View>
      ))}
    </View>
  );
}
