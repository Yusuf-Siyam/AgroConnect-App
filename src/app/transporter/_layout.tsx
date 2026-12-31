import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/common/RoleGuard';
import { AppShell } from '@/components/navigation/AppShell';
import { transporterNav } from '@/components/navigation/navConfig';

export default function TransporterLayout() {
  return (
    <RoleGuard role="transporter">
      <AppShell config={transporterNav}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F3F5F1' } }} />
      </AppShell>
    </RoleGuard>
  );
}
