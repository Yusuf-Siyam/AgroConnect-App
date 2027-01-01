import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Link, router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { Stitch } from '@/components/common/Stitch';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listMyEmergencyListings } from '@/features/farmer/emergencyService';
import { listHarvestRecords } from '@/features/farmer/harvestService';
import { listProducts, getProductStats } from '@/features/farmer/productService';
import { useTranslation } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';
import { useAuth } from '@/providers/AuthProvider';

function StatTile({
  label,
  value,
  icon,
  tone = 'default',
  href,
  locale,
}: {
  label: string;
  value: number;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'warning' | 'danger';
  href: Href;
  locale: 'bn' | 'en';
}) {
  const toneColor = tone === 'danger' ? theme.colors.sindur : tone === 'warning' ? theme.colors.warning : theme.colors.neel;
  const bg = tone === 'danger' ? theme.colors.sindurTint : tone === 'warning' ? theme.colors.holudTint : '#F6F8F5';
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        className="min-w-[150px] flex-1 rounded-card border border-line bg-surface p-4 active:opacity-85"
      >
        <View className="gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: bg }}>
            <Ionicons name={icon} size={20} color={toneColor} />
          </View>
          <View className="gap-1">
            <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 32, lineHeight: 44, color: toneColor, fontVariant: ['tabular-nums'] }}>
              {formatNumber(value, locale)}
            </AppText>
            <AppText variant="caption">{label}</AppText>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

function ActionRow({
  title,
  detail,
  href,
  tone = 'default',
}: {
  title: string;
  detail: string;
  href: Href;
  tone?: 'default' | 'warning' | 'danger';
}) {
  const color = tone === 'danger' ? theme.colors.sindur : tone === 'warning' ? theme.colors.warning : theme.colors.primary;
  const bg = tone === 'danger' ? theme.colors.sindurTint : tone === 'warning' ? theme.colors.holudTint : '#E3F1E9';
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={title}
        className="min-h-[52px] flex-row items-center gap-3 rounded-[10px] border border-line bg-surface px-3 py-3 active:opacity-85"
      >
        <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: bg }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        </View>
        <View className="flex-1 gap-0.5">
          <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.neel }} numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" numberOfLines={1}>{detail}</AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.subtle} />
      </Pressable>
    </Link>
  );
}

export default function FarmerDashboard() {
  const { t, locale } = useTranslation();
  const { profile } = useAuth();
  const stats = useQuery({ queryKey: ['farmer', 'product-stats'], queryFn: getProductStats });
  const harvestReady = useQuery({
    queryKey: ['farmer', 'harvest-records', 'ready-dashboard'],
    queryFn: () => listHarvestRecords({ status: 'ready', limit: 5, offset: 0 }),
  });
  const harvestTotal = useQuery({
    queryKey: ['farmer', 'harvest-records', 'dashboard-total'],
    queryFn: () => listHarvestRecords({ limit: 1, offset: 0 }),
  });
  const products = useQuery({
    queryKey: ['farmer', 'products', 'dashboard-low-stock'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
  });
  const emergency = useQuery({
    queryKey: ['farmer', 'emergency-listings', 'dashboard'],
    queryFn: listMyEmergencyListings,
  });

  const lowStockItems = (products.data?.items ?? []).filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).slice(0, 4);
  const now = Date.now();
  const soonMs = 24 * 60 * 60 * 1000;
  const expiringDeals = (emergency.data ?? [])
    .filter((d) => d.status === 'active')
    .filter((d) => {
      const ms = new Date(d.expiresAt).getTime();
      return Number.isFinite(ms) && ms > now && ms - now <= soonMs;
    })
    .slice(0, 4);

  const readyItems = (harvestReady.data?.items ?? []).slice(0, 4);
  const greetingName = profile?.displayName ? `, ${profile.displayName}` : '';

  return (
    <FarmerPage title={t('farmer.dashboard.title')} subtitle={t('farmer.dashboard.subtitle')}>
      <View className="overflow-hidden rounded-section border border-neel bg-neel px-5 py-5 sm:px-6">
        <View className="gap-4">
          <View className="flex-row flex-wrap items-start justify-between gap-4">
            <View className="min-w-[220px] flex-1 gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 26, lineHeight: 36, color: '#FFFFFF' }}>
                {`${t('dashboard.welcome')}${greetingName}`}
              </AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 15, lineHeight: 24, color: '#D9DEEE' }}>
                {t('farmer.dashboard.nextActionsSubtitle')}
              </AppText>
            </View>
            <View className="flex-row flex-wrap gap-2">
              <Pressable accessibilityRole="link" accessibilityLabel={t('farmer.dashboard.manageProducts')} onPress={() => router.push('/farmer/products' as Href)} className="min-h-[44px] rounded-[10px] px-4 py-2.5 active:opacity-85" style={{ backgroundColor: '#7FD6A8' }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: '#17224D' }}>{t('farmer.dashboard.manageProducts')}</AppText>
              </Pressable>
              <Pressable accessibilityRole="link" accessibilityLabel={t('farmer.dashboard.manageHarvest')} onPress={() => router.push('/farmer/harvest' as Href)} className="min-h-[44px] rounded-[10px] border px-4 py-2.5 active:opacity-85" style={{ borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: '#FFFFFF' }}>{t('farmer.dashboard.manageHarvest')}</AppText>
              </Pressable>
            </View>
          </View>
          <Stitch count={18} color="#7FD6A8" />
          <View className="flex-row flex-wrap gap-3">
            <View className="min-w-[120px] flex-1 gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 32, lineHeight: 44, color: '#7FD6A8', fontVariant: ['tabular-nums'] }}>{formatNumber(stats.data?.active ?? 0, locale)}</AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 13, lineHeight: 20, color: '#D9DEEE' }}>{t('farmer.dashboard.activeProducts')}</AppText>
            </View>
            <View className="min-w-[120px] flex-1 gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 32, lineHeight: 44, color: '#F2B233', fontVariant: ['tabular-nums'] }}>{formatNumber(stats.data?.lowStock ?? 0, locale)}</AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 13, lineHeight: 20, color: '#D9DEEE' }}>{t('farmer.dashboard.lowStock')}</AppText>
            </View>
            <View className="min-w-[120px] flex-1 gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 32, lineHeight: 44, color: '#7FD0EC', fontVariant: ['tabular-nums'] }}>{formatNumber(readyItems.length, locale)}</AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 13, lineHeight: 20, color: '#D9DEEE' }}>{t('farmer.dashboard.readyHarvests')}</AppText>
            </View>
          </View>
        </View>
      </View>

      {(stats.isError || harvestReady.isError || products.isError || emergency.isError) ? (
        <StateView state="error" message={t(farmerApiErrorKey(((stats.error || harvestReady.error || products.error || emergency.error) as { code?: string } | null)?.code))} onRetry={() => { void stats.refetch(); void harvestReady.refetch(); void products.refetch(); void emergency.refetch(); }} />
      ) : null}

      <View className="gap-4">
        <View className="gap-1">
          <AppText variant="sectionTitle">{t('farmer.dashboard.nextActions')}</AppText>
          <AppText variant="caption">{t('farmer.dashboard.nextActionsSubtitle')}</AppText>
        </View>
        <View className="flex-row flex-wrap gap-4">
          <Card className="min-w-[280px] flex-1 gap-3 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.dashboard.readyHarvests')}</AppText>
              <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: '#E3F1E9' }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.primary }}>{formatNumber(readyItems.length, locale)}</AppText>
              </View>
            </View>
            {harvestReady.isPending ? <StateView state="loading" /> : readyItems.length === 0 ? <AppText variant="caption">{t('farmer.dashboard.noReadyHarvests')}</AppText> : (
              <View className="gap-2">
                {readyItems.map((item) => (
                  <ActionRow key={item.id} title={item.crop} detail={`${t('farmer.harvest.expectedHarvestDate')}: ${item.expectedHarvestDate}`} href={'/farmer/harvest' as Href} />
                ))}
              </View>
            )}
          </Card>

          <Card className="min-w-[280px] flex-1 gap-3 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.dashboard.lowStock')}</AppText>
              <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: theme.colors.sindurTint }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.sindur }}>{formatNumber(lowStockItems.length, locale)}</AppText>
              </View>
            </View>
            {products.isPending ? <StateView state="loading" /> : lowStockItems.length === 0 ? <AppText variant="caption">{t('farmer.dashboard.noLowStock')}</AppText> : (
              <View className="gap-2">
                {lowStockItems.map((item) => (
                  <ActionRow key={item.id} title={locale === 'bn' ? item.name.bn : item.name.en} detail={`${t('common.stock')}: ${formatNumber(item.stock, locale)} / ${formatNumber(item.lowStockThreshold, locale)}`} href={{ pathname: '/farmer/products/[id]', params: { id: item.id } } as Href} tone="danger" />
                ))}
              </View>
            )}
          </Card>

          <Card className="min-w-[280px] flex-1 gap-3 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.dashboard.expiringDeals')}</AppText>
              <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: theme.colors.holudTint }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: '#8A5A00' }}>{formatNumber(expiringDeals.length, locale)}</AppText>
              </View>
            </View>
            {emergency.isPending ? <StateView state="loading" /> : expiringDeals.length === 0 ? <AppText variant="caption">{t('farmer.dashboard.noExpiringDeals')}</AppText> : (
              <View className="gap-2">
                {expiringDeals.map((item) => (
                  <ActionRow key={item.id} title={`${item.discountPercent}%`} detail={formatDateTime(item.expiresAt, locale) || t('common.notAvailable')} href={'/farmer/emergency' as Href} tone="warning" />
                ))}
              </View>
            )}
            <Link href={'/farmer/emergency' as Href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={t('farmer.dashboard.manageDiscounts')} className="min-h-[44px] items-center justify-center rounded-[10px] border border-line bg-surface active:opacity-80">
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.neel }}>{t('farmer.dashboard.manageDiscounts')}</AppText>
              </Pressable>
            </Link>
          </Card>
        </View>
      </View>

      <View className="gap-3">
        <AppText variant="sectionTitle">{t('farmer.dashboard.quickLinks')}</AppText>
        <View className="flex-row flex-wrap gap-3">
          {[
            { href: '/farmer/products', label: t('farmer.dashboard.manageProducts'), icon: 'leaf-outline' as const },
            { href: '/farmer/harvest', label: t('farmer.dashboard.manageHarvest'), icon: 'calendar-outline' as const },
            { href: '/farmer/emergency', label: t('farmer.more.emergency'), icon: 'flash-outline' as const },
            { href: '/farmer/groups', label: t('farmer.more.groups'), icon: 'people-outline' as const },
            { href: '/farmer/batches', label: t('farmer.more.batches'), icon: 'qr-code-outline' as const },
            { href: '/farmer/ai', label: t('farmer.tab.ai'), icon: 'sparkles-outline' as const },
          ].map((item) => (
            <Link key={item.href} href={item.href as Href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={item.label} className="min-w-[160px] flex-1 flex-row items-center gap-3 rounded-card border border-line bg-surface px-4 py-4 active:opacity-85">
                <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: '#E3F1E9' }}>
                  <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
                </View>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.neel, flex: 1 }}>{item.label}</AppText>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>

      {stats.isPending ? <StateView state="loading" /> : null}
      {stats.data ? (
        <View className="gap-3">
          <AppText variant="sectionTitle">{t('admin.overview.title')}</AppText>
          <View className="flex-row flex-wrap gap-3">
            <StatTile label={t('farmer.dashboard.totalProducts')} value={stats.data.total} icon="leaf-outline" href={'/farmer/products' as Href} locale={locale} />
            <StatTile label={t('farmer.dashboard.activeProducts')} value={stats.data.active} icon="checkmark-circle-outline" href={'/farmer/products' as Href} locale={locale} />
            <StatTile label={t('farmer.dashboard.draftProducts')} value={stats.data.draft} icon="document-text-outline" href={'/farmer/products' as Href} locale={locale} />
            <StatTile label={t('farmer.dashboard.outOfStock')} value={stats.data.outOfStock} icon="cube-outline" tone="warning" href={'/farmer/products' as Href} locale={locale} />
            <StatTile label={t('farmer.dashboard.lowStock')} value={stats.data.lowStock} icon="warning-outline" tone="danger" href={'/farmer/products' as Href} locale={locale} />
            <StatTile label={t('farmer.dashboard.harvestRecords')} value={harvestTotal.data?.total ?? 0} icon="calendar-outline" href={'/farmer/harvest' as Href} locale={locale} />
          </View>
        </View>
      ) : null}
    </FarmerPage>
  );
}
