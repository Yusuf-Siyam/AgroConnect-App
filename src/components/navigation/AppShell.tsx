import { Ionicons } from '@expo/vector-icons';
import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Stitch } from '@/components/common/Stitch';
import { totalUnreadChatCount } from '@/features/chat/unreadChatCount';
import { useChats } from '@/features/chat/useChat';
import { useNotificationCenter } from '@/features/chat/useNotificationCenter';
import { useTranslation } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import { fontFamilies, theme } from '@/theme';
import { threadVars, getThread } from '@/theme/thread';

import { NavigationBackButton } from './NavigationBackButton';
import { SeasonChip } from './SeasonChip';
import { AppShellProvider } from './AppShellContext';
import { isNavActive, type NavItem, type RoleNavConfig } from './navConfig';

function IconAction({
  icon,
  label,
  onPress,
  badgeCount = 0,
  color = theme.colors.neel,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badgeCount?: number;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="relative min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-surface active:opacity-80"
    >
      <Ionicons name={icon} size={20} color={color} />
      {badgeCount > 0 ? (
        <View className="absolute -right-1 -top-1 min-h-5 min-w-5 items-center justify-center rounded-full bg-sindur px-1">
          <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 11, lineHeight: 14, color: '#FFFFFF' }}>
            {badgeCount > 99 ? '99+' : badgeCount}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

function SidebarItem({
  item,
  active,
  onNeel,
}: {
  item: NavItem;
  active: boolean;
  onNeel: string;
}) {
  const { t } = useTranslation();
  const iconName = active && item.activeIcon ? item.activeIcon : item.icon;
  return (
    <Link href={item.href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t(item.labelKey)}
        className="min-h-11 flex-row items-center gap-3 rounded-xl px-3 py-2.5"
        style={({ hovered, pressed }) => [
          active ? { backgroundColor: 'rgba(255,255,255,0.10)' } : null,
          !active && hovered ? { backgroundColor: 'rgba(255,255,255,0.06)' } : null,
          pressed ? { opacity: 0.85 } : null,
        ]}
      >
        {active ? <Stitch orientation="vertical" count={3} color={onNeel} gap={3} length={6} /> : <View style={{ width: 2 }} />}
        <Ionicons name={iconName} size={20} color={active ? onNeel : '#C9D1E8'} />
        <AppText
          numberOfLines={1}
          style={{
            fontFamily: active ? fontFamilies.hind.semibold : fontFamilies.hind.medium,
            fontSize: 15,
            lineHeight: 24,
            color: active ? onNeel : '#D9DEEE',
            flex: 1,
          }}
        >
          {t(item.labelKey)}
        </AppText>
      </Pressable>
    </Link>
  );
}

function MobileMoreSheet({
  visible,
  onClose,
  items,
  config,
  pathname,
}: {
  visible: boolean;
  onClose: () => void;
  items: NavItem[];
  config: RoleNavConfig;
  pathname: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const thread = getThread(config.role);
  // Pass thread vars to modal/sheet (renders outside role wrapper).
  const tv = threadVars(config.role) as any;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(23,34,77,0.25)' }, tv]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.cancel')} />
        <View
          className="bg-surface border-t border-line"
          style={{ borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: Math.max(insets.bottom, 16), maxHeight: '75%' }}
        >
          <View className="items-center py-3">
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#D3D8D2' }} />
          </View>
          <View className="px-5 pb-2">
            <AppText variant="sectionTitle">{t('nav.more')}</AppText>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8 }}>
            {items.map((item) => {
              const active = isNavActive(pathname, item, String(config.home));
              const iconName = active && item.activeIcon ? item.activeIcon : item.icon;
              return (
                <Pressable
                  key={String(item.href)}
                  accessibilityRole="link"
                  accessibilityLabel={t(item.labelKey)}
                  onPress={() => {
                    onClose();
                    router.push(item.href);
                  }}
                  className="min-h-12 flex-row items-center gap-3 rounded-xl px-3 py-3"
                  style={active ? { backgroundColor: thread.tint } : undefined}
                >
                  <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: active ? '#FFFFFF' : thread.tint }}>
                    <Ionicons name={iconName} size={20} color={thread.onLight} />
                  </View>
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 15, lineHeight: 24, color: theme.colors.neel, flex: 1 }}>
                    {t(item.labelKey)}
                  </AppText>
                  <Ionicons name="chevron-forward" size={18} color={theme.colors.subtle} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function AppShell({
  config,
  children,
}: {
  config: RoleNavConfig;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { profile, logout } = useAuth();
  const uid = profile?.uid ?? '';
  const role = profile?.role ?? config.role;
  const center = useNotificationCenter(uid);
  const chats = useChats(uid, role);
  const unreadNotificationCount = center.unread.data?.count ?? 0;
  const unreadChatCount = totalUnreadChatCount(chats.items, uid, role);
  const [moreOpen, setMoreOpen] = useState(false);

  const thread = getThread(config.role);
  const tv = threadVars(config.role) as any;

  const activeDesktop = useMemo(
    () => config.desktop.find((item) => isNavActive(pathname, item, String(config.home))),
    [config.desktop, config.home, pathname],
  );
  const activeMobile = useMemo(
    () => config.mobile.find((item) => isNavActive(pathname, item, String(config.home))),
    [config.mobile, config.home, pathname],
  );
  const moreActive = useMemo(
    () => config.more.some((item) => isNavActive(pathname, item, String(config.home))),
    [config.more, config.home, pathname],
  );

  const title = activeDesktop ? t(activeDesktop.labelKey) : activeMobile ? t(activeMobile.labelKey) : t(config.titleKey);
  const showBack = pathname.replace(/\/+$/, '') !== String(config.home).replace(/\/+$/, '');

  const topbar = (
    <View className="border-b border-line bg-surface" style={{ minHeight: 64 }}>
      <View className="mx-auto flex-row items-center gap-3 px-4 py-3" style={{ maxWidth: 1152, width: '100%' }}>
        <View className="flex-1 flex-row items-center gap-2">
          {showBack ? <NavigationBackButton compact /> : null}
          <AppText
            numberOfLines={1}
            style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel, flex: 1 }}
          >
            {title}
          </AppText>
        </View>
        <View className="flex-row items-center gap-2">
          {config.showCartInTopbar ? (
            <IconAction
              icon="cart-outline"
              label={t('buyer.tab.cart')}
              onPress={() => router.push('/buyer/cart' as Href)}
            />
          ) : null}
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
            onPress={() => router.push('/profile' as Href)}
          />
          <View className="ml-1">
            <LanguageSwitcher compact />
          </View>
        </View>
      </View>
    </View>
  );

  const mobileBar = !isDesktop ? (
    <View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom, 10),
        borderRadius: 20,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.line,
        paddingHorizontal: 8,
        paddingVertical: 8,
        shadowColor: '#17224D',
        shadowOpacity: 0.1,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      <View className="flex-row items-center justify-around">
        {config.mobile.map((item) => {
          const active = isNavActive(pathname, item, String(config.home));
          const iconName = active && item.activeIcon ? item.activeIcon : item.icon;
          return (
            <Link key={String(item.href)} href={item.href} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t(item.labelKey)}
                className="min-h-11 min-w-11 items-center justify-center rounded-xl px-2 py-1.5"
                style={active ? { backgroundColor: thread.tint } : undefined}
              >
                <Ionicons name={iconName} size={22} color={active ? thread.onLight : theme.colors.subtle} />
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: fontFamilies.hind.medium,
                    fontSize: 11,
                    lineHeight: 16,
                    color: active ? thread.onLight : theme.colors.subtle,
                    marginTop: 2,
                  }}
                >
                  {t(item.labelKey)}
                </AppText>
              </Pressable>
            </Link>
          );
        })}
        {config.more.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('nav.more')}
            onPress={() => setMoreOpen(true)}
            className="min-h-11 min-w-11 items-center justify-center rounded-xl px-2 py-1.5"
            style={moreActive ? { backgroundColor: thread.tint } : undefined}
          >
            <Ionicons name={moreActive ? 'grid' : 'grid-outline'} size={22} color={moreActive ? thread.onLight : theme.colors.subtle} />
            <AppText
              numberOfLines={1}
              style={{
                fontFamily: fontFamilies.hind.medium,
                fontSize: 11,
                lineHeight: 16,
                color: moreActive ? thread.onLight : theme.colors.subtle,
                marginTop: 2,
              }}
            >
              {t('nav.more')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  ) : null;

  return (
    <AppShellProvider value={{ role: config.role, config, isDesktop }}>
      <View style={[{ flex: 1, minHeight: 0, backgroundColor: theme.colors.kapor, flexDirection: isDesktop ? 'row' : 'column' }, tv]}>
        {isDesktop ? (
          <View style={{ width: 240, backgroundColor: theme.colors.neel, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 12) }}>
            <View style={{ flex: 1, minHeight: 0 }}>
              <View className="px-5 pb-5 pt-4 gap-3">
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-2xl" style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}>
                    <Ionicons name="leaf" size={20} color={thread.onNeel} />
                  </View>
                  <View className="flex-1">
                    <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 18, lineHeight: 28, color: '#FFFFFF' }}>
                      {t('common.appName')}
                    </AppText>
                    <View className="self-start rounded-full px-2 py-0.5 mt-0.5" style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}>
                      <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 11, lineHeight: 16, color: thread.onNeel }}>
                        {t(config.titleKey)}
                      </AppText>
                    </View>
                  </View>
                </View>
              </View>

              <ScrollView style={{ flex: 1, minHeight: 0 }} contentContainerStyle={{ paddingHorizontal: 12, gap: 4, paddingBottom: 12 }}>
                {config.desktop.map((item) => (
                  <SidebarItem
                    key={String(item.href)}
                    item={item}
                    active={isNavActive(pathname, item, String(config.home))}
                    onNeel={thread.onNeel}
                  />
                ))}
              </ScrollView>

              <View className="px-4 gap-3 pt-3 border-t border-white/10">
                <SeasonChip tone="neel" />
                <Link href={'/profile' as Href} asChild>
                  <Pressable accessibilityRole="link" accessibilityLabel={t('profile.title')} className="flex-row items-center gap-3 rounded-xl px-2 py-2 active:opacity-80">
                    <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}>
                      <Ionicons name="person" size={18} color="#E8ECF7" />
                    </View>
                    <View className="flex-1">
                      <AppText numberOfLines={1} style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: '#FFFFFF' }}>
                        {profile?.displayName ?? t('profile.title')}
                      </AppText>
                      <AppText numberOfLines={1} style={{ fontFamily: fontFamilies.hind.regular, fontSize: 11, lineHeight: 16, color: '#C9D1E8' }}>
                        {t('profile.title')}
                      </AppText>
                    </View>
                  </Pressable>
                </Link>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.signOut')}
                  onPress={() => void logout()}
                  className="min-h-11 flex-row items-center gap-2 rounded-xl px-2 py-2 active:opacity-80"
                >
                  <Ionicons name="log-out-outline" size={18} color="#E8ECF7" />
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 13, lineHeight: 20, color: '#E8ECF7' }}>
                    {t('common.signOut')}
                  </AppText>
                </Pressable>
              </View>
            </View>
            {/* Faint vertical running stitch down the right edge */}
            <View style={{ position: 'absolute', top: 0, right: 6, bottom: 0, justifyContent: 'center' }} pointerEvents="none">
              <Stitch orientation="vertical" count={28} color={thread.onNeel} gap={8} length={8} thickness={2} style={{ opacity: 0.18 }} />
            </View>
          </View>
        ) : null}

        <View style={{ flex: 1, minHeight: 0 }}>
          <SafeAreaView edges={isDesktop ? ['top'] : ['top']} style={{ backgroundColor: theme.colors.surface }}>
            {topbar}
          </SafeAreaView>
          <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
          {mobileBar}
          <MobileMoreSheet
            visible={moreOpen}
            onClose={() => setMoreOpen(false)}
            items={config.more}
            config={config}
            pathname={pathname}
          />
        </View>
      </View>
    </AppShellProvider>
  );
}
