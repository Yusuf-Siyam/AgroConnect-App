import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { RoleBadge } from '@/components/common/RoleBadge';
import { totalUnreadChatCount } from '@/features/chat/unreadChatCount';
import { useChats } from '@/features/chat/useChat';
import { useNotificationCenter } from '@/features/chat/useNotificationCenter';
import { useTranslation } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import { theme } from '@/theme';

import { NavigationBackButton } from './NavigationBackButton';

function IconAction({
  icon,
  label,
  onPress,
  badgeCount = 0,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badgeCount?: number;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      className="relative min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-surface-muted active:opacity-80"
    >
      <Ionicons name={icon} size={20} color={theme.colors.secondary} />
      {badgeCount > 0 ? (
        <View className="absolute -right-1 -top-1 min-h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1">
          <AppText className="text-[11px] font-semibold leading-4 text-white">
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

export function DashboardHeader() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const router = useRouter();
  const uid = profile?.uid ?? '';
  const role = profile?.role ?? 'farmer';
  const center = useNotificationCenter(uid);
  const chats = useChats(uid, role);
  const unreadNotificationCount = center.unread.data?.count ?? 0;
  const unreadChatCount = totalUnreadChatCount(chats.items, uid, role);

  if (!profile) return null;

  return (
    <View className="border-b border-line bg-surface/95">
      <View className="mx-auto w-full max-w-6xl px-4 py-3 sm:px-6">
        <View className="flex-row items-center gap-3">
          <NavigationBackButton compact />
          <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft">
            <Ionicons name="leaf" size={20} color={theme.colors.primary} />
          </View>
          <View className="flex-1 gap-0.5">
            <AppText variant="caption" className="text-muted">
              {t('common.appName')}
            </AppText>
            <AppText className="font-semibold text-ink" numberOfLines={1}>
              {profile.displayName}
            </AppText>
          </View>
          <View className="flex-row items-center gap-2">
            <IconAction
              icon="chatbubble-ellipses-outline"
              label={
                unreadChatCount > 0
                  ? `${t('chat.messages')}: ${unreadChatCount} ${t('chat.unreadMessages')}`
                  : t('chat.messages')
              }
              onPress={() => router.push('/chat' as Href)}
              badgeCount={unreadChatCount}
            />
            <IconAction
              icon="notifications-outline"
              label={t('chat.notifications.bell')}
              onPress={() => router.push('/chat/notifications' as Href)}
              badgeCount={unreadNotificationCount}
            />
            <IconAction
              icon="person-circle-outline"
              label={t('profile.title')}
              onPress={() => router.push('/profile')}
            />
          </View>
        </View>

        <View className="mt-3 flex-row flex-wrap items-center justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <RoleBadge role={profile.role} />
            <AppText variant="caption" className="hidden text-muted sm:flex">
              {t('dashboard.welcome')}
            </AppText>
          </View>
          <LanguageSwitcher compact />
        </View>
      </View>
    </View>
  );
}
