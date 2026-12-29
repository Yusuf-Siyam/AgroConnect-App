import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Screen } from '@/components/common/Screen';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/utils/units';
import { theme } from '@/theme';

export type AdminModuleLink = {
  href: string;
  labelKey: TranslationKey;
  detailKey: TranslationKey;
  icon: keyof typeof Ionicons.glyphMap;
  tint: 'green' | 'amber' | 'blue';
  countKey?: 'users' | 'products' | 'orders' | 'openReports';
};

export const ADMIN_LINKS: readonly AdminModuleLink[] = [
  {
    href: '/admin/users',
    labelKey: 'admin.nav.users',
    detailKey: 'admin.nav.usersDetail',
    icon: 'people-outline',
    tint: 'green',
    countKey: 'users',
  },
  {
    href: '/admin/products',
    labelKey: 'admin.nav.products',
    detailKey: 'admin.nav.productsDetail',
    icon: 'cube-outline',
    tint: 'green',
    countKey: 'products',
  },
  {
    href: '/admin/reports',
    labelKey: 'admin.nav.reports',
    detailKey: 'admin.nav.reportsDetail',
    icon: 'flag-outline',
    tint: 'amber',
    countKey: 'openReports',
  },
  {
    href: '/admin/orders',
    labelKey: 'admin.nav.orders',
    detailKey: 'admin.nav.ordersDetail',
    icon: 'receipt-outline',
    tint: 'green',
    countKey: 'orders',
  },
  {
    href: '/admin/payments',
    labelKey: 'admin.nav.payments',
    detailKey: 'admin.nav.paymentsDetail',
    icon: 'wallet-outline',
    tint: 'green',
  },
  {
    href: '/admin/commissions',
    labelKey: 'admin.nav.commissions',
    detailKey: 'admin.nav.commissionsDetail',
    icon: 'pricetag-outline',
    tint: 'green',
  },
  {
    href: '/admin/analytics',
    labelKey: 'admin.nav.analytics',
    detailKey: 'admin.nav.analyticsDetail',
    icon: 'bar-chart-outline',
    tint: 'blue',
  },
  {
    href: '/admin/security',
    labelKey: 'admin.nav.security',
    detailKey: 'admin.nav.securityDetail',
    icon: 'shield-checkmark-outline',
    tint: 'green',
  },
];

const tintStyles: Record<AdminModuleLink['tint'], { badge: string; color: string }> = {
  green: { badge: 'bg-primary-soft', color: theme.colors.primaryDark },
  amber: { badge: 'bg-warning-soft', color: theme.colors.warning },
  blue: { badge: 'bg-info-soft', color: theme.colors.info },
};

function RefreshButton({
  onPress,
  loading,
}: {
  onPress: () => void;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const inactive = Boolean(loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.refresh')}
      accessibilityState={{ disabled: inactive, busy: inactive }}
      disabled={inactive}
      onPress={onPress}
      className={`min-h-11 flex-row items-center gap-2 self-start rounded-xl border border-line bg-surface px-4 shadow-sm ${
        inactive ? 'opacity-60' : 'active:opacity-80 hover:border-primary/40'
      }`}
    >
      {inactive ? (
        <ActivityIndicator size="small" color={theme.colors.primaryDark} />
      ) : (
        <Ionicons name="refresh-outline" size={17} color={theme.colors.primaryDark} />
      )}
      <AppText variant="label" className="text-primary-dark">
        {t('common.refresh')}
      </AppText>
    </Pressable>
  );
}

export function AdminPage({
  title,
  subtitle,
  meta,
  onRefresh,
  refreshing,
  children,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  children: ReactNode;
}) {
  return (
    <Screen scroll>
      {/* DashboardHeader is rendered once by RoleNavigator (src/app/admin/_layout.tsx). */}
      <View className="mx-auto w-full max-w-6xl gap-6 px-4 py-6 pb-10 sm:px-6">
        <View className="flex-row flex-wrap items-start justify-between gap-3">
          <View className="flex-1 gap-1.5">
            <AppText variant="pageTitle">{title}</AppText>
            {subtitle ? <AppText variant="subtitle">{subtitle}</AppText> : null}
            {meta ? (
              <View className="mt-1 self-start rounded-full border border-line bg-surface-muted px-3 py-1">
                <AppText variant="caption" className="text-xs text-muted">
                  {meta}
                </AppText>
              </View>
            ) : null}
          </View>
          {onRefresh ? <RefreshButton onPress={onRefresh} loading={refreshing} /> : null}
        </View>
        {children}
      </View>
    </Screen>
  );
}

export function AdminLinkGrid({
  counts,
}: {
  counts?: Partial<Record<'users' | 'products' | 'orders' | 'openReports', number>>;
}) {
  const { t, locale } = useTranslation();
  return (
    <View className="flex-row flex-wrap gap-3">
      {ADMIN_LINKS.map((link) => {
        const tint = tintStyles[link.tint];
        const count = link.countKey ? counts?.[link.countKey] : undefined;
        return (
          <Link key={link.href} href={link.href as Href} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t(link.labelKey)}
              className="min-w-[220px] max-w-full flex-1 basis-full gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card active:opacity-80 hover:border-primary/40 sm:basis-[46%] lg:basis-[23%]"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className={`h-10 w-10 items-center justify-center rounded-xl ${tint.badge}`}>
                  <Ionicons name={link.icon} size={20} color={tint.color} />
                </View>
                <View className="flex-row items-center gap-2">
                  {count !== undefined ? (
                    <View className="rounded-full border border-line bg-surface-muted px-2.5 py-1">
                      <AppText variant="caption" className="text-xs font-semibold text-ink">
                        {formatNumber(count, locale)}
                      </AppText>
                    </View>
                  ) : null}
                  <Ionicons name="chevron-forward" size={16} color={theme.colors.muted} />
                </View>
              </View>
              <View className="gap-1">
                <AppText variant="cardTitle" numberOfLines={1}>
                  {t(link.labelKey)}
                </AppText>
                <AppText variant="caption" numberOfLines={2}>
                  {t(link.detailKey)}
                </AppText>
              </View>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
