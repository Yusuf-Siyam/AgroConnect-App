import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import { DashboardHeader } from '@/components/navigation/DashboardHeader';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';

export const ADMIN_LINKS: readonly { href: string; labelKey: TranslationKey; detailKey: TranslationKey }[] = [
  { href: '/admin/users', labelKey: 'admin.nav.users', detailKey: 'admin.nav.usersDetail' },
  { href: '/admin/products', labelKey: 'admin.nav.products', detailKey: 'admin.nav.productsDetail' },
  { href: '/admin/reports', labelKey: 'admin.nav.reports', detailKey: 'admin.nav.reportsDetail' },
  { href: '/admin/orders', labelKey: 'admin.nav.orders', detailKey: 'admin.nav.ordersDetail' },
  { href: '/admin/payments', labelKey: 'admin.nav.payments', detailKey: 'admin.nav.paymentsDetail' },
  { href: '/admin/commissions', labelKey: 'admin.nav.commissions', detailKey: 'admin.nav.commissionsDetail' },
  { href: '/admin/analytics', labelKey: 'admin.nav.analytics', detailKey: 'admin.nav.analyticsDetail' },
  { href: '/admin/security', labelKey: 'admin.nav.security', detailKey: 'admin.nav.securityDetail' },
];

export function AdminPage({
  title,
  subtitle,
  onRefresh,
  refreshing,
  children,
}: {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Screen scroll>
      <DashboardHeader />
      <View className="mx-auto w-full max-w-6xl gap-6 px-4 py-6 sm:px-6">
        <View className="flex-row flex-wrap items-start justify-between gap-3">
          <View className="flex-1 gap-1.5">
            <AppText variant="pageTitle">{title}</AppText>
            {subtitle ? <AppText variant="subtitle">{subtitle}</AppText> : null}
          </View>
          {onRefresh ? (
            <Button
              label={t('common.refresh')}
              variant="outline"
              loading={refreshing}
              onPress={onRefresh}
            />
          ) : null}
        </View>
        {children}
      </View>
    </Screen>
  );
}

export function AdminLinkGrid() {
  const { t } = useTranslation();
  return (
    <View className="gap-3">
      {ADMIN_LINKS.map((link) => (
        <Link key={link.href} href={link.href as Href} asChild>
          <Card accessibilityRole="button" className="gap-1 active:opacity-80">
            <AppText variant="cardTitle">{t(link.labelKey)}</AppText>
            <AppText variant="caption">{t(link.detailKey)}</AppText>
          </Card>
        </Link>
      ))}
    </View>
  );
}
