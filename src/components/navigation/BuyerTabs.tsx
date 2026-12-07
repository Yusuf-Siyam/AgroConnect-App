import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

/** Buyer-only bottom navigation. */
export function BuyerTabs() {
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
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('buyer.tab.marketplace'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'storefront' : 'storefront-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="deals"
        options={{
          title: t('buyer.tab.deals'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'pricetag' : 'pricetag-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: t('buyer.tab.groups'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: t('buyer.tab.cart'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'cart' : 'cart-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="wishlist"
        options={{
          title: t('buyer.tab.wishlist'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'heart' : 'heart-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: t('buyer.tab.orders'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="trace"
        options={{
          title: t('buyer.tab.trace'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'qr-code' : 'qr-code-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('buyer.tab.profile'),
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={typeof color === 'string' ? color : theme.colors.muted} />
          ),
        }}
      />
    </Tabs>
  );
}
