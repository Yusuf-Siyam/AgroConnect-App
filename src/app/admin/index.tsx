import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Pressable, View } from 'react-native';

import { AdminLinkGrid, AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { getAdminOverview } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';

type KpiTone = 'green' | 'warning' | 'danger' | 'neutral';

type KpiCard = {
  key: string;
  label: string;
  value: number;
  href: Href;
  icon: keyof typeof Ionicons.glyphMap;
  tone: KpiTone;
};

const toneStyles: Record<KpiTone, { badge: string; border: string; color: string; value: string }> = {
  green: {
    badge: 'bg-primary-soft',
    border: 'border-line',
    color: theme.colors.primaryDark,
    value: 'text-ink',
  },
  warning: {
    badge: 'bg-warning-soft',
    border: 'border-warning/25',
    color: theme.colors.warning,
    value: 'text-warning',
  },
  danger: {
    badge: 'bg-danger-soft',
    border: 'border-danger/20',
    color: theme.colors.danger,
    value: 'text-danger',
  },
  neutral: {
    badge: 'bg-surface-muted',
    border: 'border-line',
    color: theme.colors.muted,
    value: 'text-muted',
  },
};

const KPI_CARD_CLASS =
  'min-w-[140px] max-w-full flex-1 basis-[46%] gap-3 rounded-2xl border bg-surface p-4 shadow-card active:opacity-80 hover:border-primary/40 sm:basis-[30%] lg:basis-[18%]';

export default function AdminDashboardScreen() {
  const { t, locale } = useTranslation();
  const overview = useQuery({ queryKey: ['admin', 'overview'], queryFn: getAdminOverview });
  const data = overview.data;

  const kpis: KpiCard[] = data
    ? [
        {
          key: 'users',
          label: t('admin.overview.users'),
          value: data.users,
          href: '/admin/users',
          icon: 'people-outline',
          tone: 'green',
        },
        {
          key: 'products',
          label: t('admin.overview.products'),
          value: data.products,
          href: '/admin/products',
          icon: 'cube-outline',
          tone: 'green',
        },
        {
          key: 'orders',
          label: t('admin.overview.orders'),
          value: data.orders,
          href: '/admin/orders',
          icon: 'receipt-outline',
          tone: 'green',
        },
        {
          key: 'openReports',
          label: t('admin.overview.openReports'),
          value: data.openReports,
          href: '/admin/reports',
          icon: 'flag-outline',
          tone: data.openReports > 0 ? 'warning' : 'neutral',
        },
        {
          key: 'hiddenProducts',
          label: t('admin.overview.hiddenProducts'),
          value: data.hiddenProducts,
          href: '/admin/products',
          icon: 'eye-off-outline',
          tone: data.hiddenProducts > 0 ? 'danger' : 'neutral',
        },
      ]
    : [];

  return (
    <AdminPage
      title={t('admin.title')}
      subtitle={t('admin.subtitle')}
      meta={
        data
          ? t('admin.generatedAt', { value: formatDateTime(data.generatedAt, locale) })
          : undefined
      }
      onRefresh={() => void overview.refetch()}
      refreshing={overview.isFetching && !overview.isPending}
    >
      {overview.isPending ? <DashboardSkeleton /> : null}
      {overview.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((overview.error as { code?: string }).code))}
          onRetry={() => void overview.refetch()}
        />
      ) : null}
      {!overview.isPending && !overview.isError && !data ? (
        <StateView state="empty" message={t('admin.overview.empty')} />
      ) : null}

      {data ? (
        <>
          <View className="gap-4">
            <AppText variant="sectionTitle">{t('admin.overview.title')}</AppText>
            <View className="flex-row flex-wrap gap-3">
              {kpis.map((kpi) => {
                const tone = toneStyles[kpi.tone];
                return (
                  <Link key={kpi.key} href={kpi.href} asChild>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={kpi.label}
                      className={`${KPI_CARD_CLASS} ${tone.border}`}
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <View
                          className={`h-10 w-10 items-center justify-center rounded-xl ${tone.badge}`}
                        >
                          <Ionicons name={kpi.icon} size={20} color={tone.color} />
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={theme.colors.muted} />
                      </View>
                      <View className="gap-0.5">
                        <AppText variant="statValue" className={tone.value}>
                          {formatNumber(kpi.value, locale)}
                        </AppText>
                        <AppText variant="caption" numberOfLines={2}>
                          {kpi.label}
                        </AppText>
                      </View>
                    </Pressable>
                  </Link>
                );
              })}
            </View>
          </View>

          <View className="gap-4">
            <AppText variant="sectionTitle">{t('admin.tools')}</AppText>
            <AdminLinkGrid
              counts={{
                users: data.users,
                products: data.products,
                orders: data.orders,
                openReports: data.openReports,
              }}
            />
          </View>

          <View className="flex-row items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3">
            <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.primaryDark} />
            <AppText variant="caption" className="flex-1 text-primary-dark">
              {t('dashboard.secureAdmin')}
            </AppText>
          </View>
        </>
      ) : null}
    </AdminPage>
  );
}

function DashboardSkeleton() {
  const { t } = useTranslation();
  return (
    <View className="gap-6">
      <View className="gap-4">
        <AppText variant="sectionTitle">{t('admin.overview.title')}</AppText>
        <View className="flex-row flex-wrap gap-3">
          {[0, 1, 2, 3, 4].map((index) => (
            <Card key={index} className={KPI_CARD_CLASS}>
              <Skeleton height={40} width={40} />
              <Skeleton height={30} width="55%" />
              <Skeleton height={14} width="80%" />
            </Card>
          ))}
        </View>
      </View>
      <View className="gap-4">
        <AppText variant="sectionTitle">{t('admin.tools')}</AppText>
        <View className="flex-row flex-wrap gap-3">
          {[0, 1, 2, 3].map((index) => (
            <Card
              key={index}
              className="min-w-[220px] max-w-full flex-1 basis-full gap-3 rounded-2xl p-4 sm:basis-[46%] lg:basis-[23%]"
            >
              <Skeleton height={40} width={40} />
              <Skeleton height={18} width="60%" />
              <Skeleton height={14} width="90%" />
            </Card>
          ))}
        </View>
      </View>
    </View>
  );
}
