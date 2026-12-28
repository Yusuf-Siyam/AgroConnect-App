import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { getAdminAnalytics } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/units';

export default function AdminAnalyticsScreen() {
  const { t, locale } = useTranslation();
  const analytics = useQuery({ queryKey: ['admin', 'analytics'], queryFn: getAdminAnalytics });

  const rows = analytics.data
    ? [
        { label: t('admin.analytics.users'), value: formatNumber(analytics.data.users.total, locale) },
        {
          label: t('admin.analytics.verifiedUsers'),
          value: formatNumber(analytics.data.users.verified, locale),
        },
        {
          label: t('admin.analytics.products'),
          value: formatNumber(analytics.data.products.total, locale),
        },
        {
          label: t('admin.analytics.activeProducts'),
          value: formatNumber(analytics.data.products.active, locale),
        },
        {
          label: t('admin.analytics.hiddenProducts'),
          value: formatNumber(
            analytics.data.products.hidden + analytics.data.products.rejected,
            locale,
          ),
        },
        { label: t('admin.analytics.orders'), value: formatNumber(analytics.data.orders.total, locale) },
        {
          label: t('admin.analytics.revenue'),
          value: formatMoney(analytics.data.orders.revenue, locale, t('common.currency')),
        },
        {
          label: t('admin.analytics.orders7d'),
          value: formatNumber(analytics.data.orders.last7Days.orders, locale),
        },
        {
          label: t('admin.analytics.revenue7d'),
          value: formatMoney(analytics.data.orders.last7Days.revenue, locale, t('common.currency')),
        },
        {
          label: t('admin.analytics.orders30d'),
          value: formatNumber(analytics.data.orders.last30Days.orders, locale),
        },
        {
          label: t('admin.analytics.revenue30d'),
          value: formatMoney(analytics.data.orders.last30Days.revenue, locale, t('common.currency')),
        },
      ]
    : [];

  return (
    <AdminPage
      title={t('admin.analytics.title')}
      subtitle={t('admin.analytics.subtitle')}
      onRefresh={() => void analytics.refetch()}
      refreshing={analytics.isFetching && !analytics.isPending}
    >
      {analytics.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="70%" />
          <Skeleton height={18} width="85%" />
        </Card>
      ) : null}
      {analytics.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((analytics.error as { code?: string }).code))}
          onRetry={() => void analytics.refetch()}
        />
      ) : null}

      {analytics.data ? (
        <Card className="gap-3">
          <AppText variant="caption">
            {t('admin.generatedAt', {
              value: formatDateTime(analytics.data.generatedAt, locale),
            })}
          </AppText>
          {rows.map((row) => (
            <View key={row.label} className="flex-row items-center justify-between gap-3 py-1.5">
              <AppText variant="caption">{row.label}</AppText>
              <AppText variant="label">{row.value}</AppText>
            </View>
          ))}
          <AppText variant="sectionTitle">{t('admin.analytics.byRole')}</AppText>
          {(Object.keys(analytics.data.users.byRole) as (keyof typeof analytics.data.users.byRole)[]).map(
            (role) => (
              <View key={role} className="flex-row items-center justify-between gap-3 py-1.5">
                <AppText variant="caption">{t(`admin.role.${role}` as TranslationKey)}</AppText>
                <AppText variant="label">
                  {formatNumber(analytics.data!.users.byRole[role], locale)}
                </AppText>
              </View>
            ),
          )}
        </Card>
      ) : null}
    </AdminPage>
  );
}
