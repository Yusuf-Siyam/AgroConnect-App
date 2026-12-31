import { Tabs } from 'expo-router';

/** Buyer routes kept as a Tabs navigator for route-tree compatibility; shell renders navigation UI. */
export function BuyerTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}
      tabBar={() => null}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="deals" />
      <Tabs.Screen name="groups" />
      <Tabs.Screen name="cart" />
      <Tabs.Screen name="wishlist" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="trace" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
