import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/common/RoleGuard';
import { AppShell } from '@/components/navigation/AppShell';
import { buyerNav } from '@/components/navigation/navConfig';

export default function BuyerLayout() {
  return (
    <RoleGuard role="buyer">
      <AppShell config={buyerNav}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F3F5F1' } }} />
      </AppShell>
    </RoleGuard>
  );
}
