import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

/** Transporter-only bottom navigation: Dashboard, Jobs, My Deliveries, Profile. */
export function TransporterTabs() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.line,
          borderTopWidth: 1,
          height: 68,
          paddingTop: 8,
          paddingBottom: 10,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('transporter.tab.dashboard'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'speedometer' : 'speedometer-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: t('transporter.tab.jobs'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="deliveries"
        options={{
          title: t('transporter.tab.deliveries'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'cube' : 'cube-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('transporter.tab.profile'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
    </Tabs>
  );
}
