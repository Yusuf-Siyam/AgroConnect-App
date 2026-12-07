import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

/** Farmer-only bottom navigation: Dashboard, Products, Orders, AI, More. */
export function FarmerTabs() {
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
          title: t('farmer.tab.dashboard'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: t('farmer.tab.products'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'leaf' : 'leaf-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: t('farmer.tab.orders'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: t('farmer.tab.ai'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'sparkles' : 'sparkles-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('farmer.tab.more'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'grid' : 'grid-outline'}
              size={size}
              color={typeof color === 'string' ? color : theme.colors.muted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
