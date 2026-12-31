import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/common/RoleGuard';
import { AppShell } from '@/components/navigation/AppShell';
import { farmerNav } from '@/components/navigation/navConfig';

export default function FarmerLayout() {
  return (
    <RoleGuard role="farmer">
      <AppShell config={farmerNav}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F3F5F1' } }} />
      </AppShell>
    </RoleGuard>
  );
}
