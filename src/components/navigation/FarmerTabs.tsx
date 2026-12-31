import { Tabs } from 'expo-router';

/** Farmer routes kept as a Tabs navigator for route-tree compatibility; shell renders navigation UI. */
export function FarmerTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
      }}
      tabBar={() => null}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="products" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="ai" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
