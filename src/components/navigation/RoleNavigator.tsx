import { Stack } from 'expo-router';

import { DashboardHeader } from './DashboardHeader';
import { AndroidBackHandler } from './AndroidBackHandler';

/** Shared stack chrome for all four role dashboards. */
export function RoleNavigator() {
  return (
    <>
      <AndroidBackHandler />
      <Stack
        screenOptions={{
          headerShown: true,
          header: () => <DashboardHeader />,
          headerBackVisible: false,
          contentStyle: { backgroundColor: '#F7FAF7' },
        }}
      />
    </>
  );
}
