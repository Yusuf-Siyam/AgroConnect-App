import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

type Item = {
  href: Href;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

export default function FarmerMoreScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const groups: { title: string; items: Item[] }[] = [
    {
      title: t('farmer.more.title'),
      items: [
        { href: '/farmer/inventory', label: t('farmer.more.inventory'), icon: 'cube-outline' },
        { href: '/farmer/analytics', label: t('farmer.more.analytics'), icon: 'bar-chart-outline' },
        { href: '/farmer/weather', label: t('farmer.more.weather'), icon: 'partly-sunny-outline' },
        { href: '/farmer/market', label: t('farmer.more.market'), icon: 'trending-up-outline' },
        { href: '/farmer/guides' as Href, label: t('farmer.more.guides'), icon: 'book-outline' },
      ],
    },
    {
      title: t('farmer.more.harvest'),
      items: [
        { href: '/farmer/harvest' as Href, label: t('farmer.more.harvest'), icon: 'calendar-outline' },
        { href: '/farmer/batches' as Href, label: t('farmer.more.batches'), icon: 'qr-code-outline' },
        { href: '/farmer/emergency' as Href, label: t('farmer.more.emergency'), icon: 'flash-outline' },
        { href: '/farmer/groups' as Href, label: t('farmer.more.groups'), icon: 'people-outline' },
        { href: '/farmer/ai' as Href, label: t('farmer.more.ai'), icon: 'sparkles-outline' },
      ],
    },
    {
      title: t('profile.title'),
      items: [{ href: '/profile', label: t('farmer.more.profile'), icon: 'person-circle-outline' }],
    },
  ];

  return (
    <FarmerPage title={t('farmer.more.title')} subtitle={t('farmer.more.subtitle')}>
      <View className="gap-4">
        {groups.map((group) => (
          <Card key={group.title} className="gap-1 p-2">
            <AppText variant="label" className="px-3 pb-1 pt-2 text-muted">
              {group.title}
            </AppText>
            {group.items.map((item, index) => (
              <Pressable
                key={String(item.href)}
                accessibilityRole="link"
                accessibilityLabel={item.label}
                onPress={() => router.push(item.href)}
                className={`min-h-14 flex-row items-center gap-3 rounded-xl px-3 py-3 active:bg-surface-muted ${
                  index < group.items.length - 1 ? 'border-b border-line-soft' : ''
                }`}
              >
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
                  <Ionicons name={item.icon} size={20} color={theme.colors.primary} />
                </View>
                <AppText className="flex-1 font-medium text-ink">{item.label}</AppText>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.muted} />
              </Pressable>
            ))}
          </Card>
        ))}
      </View>
    </FarmerPage>
  );
}
