import { Stack } from 'expo-router';

import { RoleGuard } from '@/components/common/RoleGuard';
import { AppShell } from '@/components/navigation/AppShell';
import { adminNav } from '@/components/navigation/navConfig';

export default function AdminLayout() {
  return (
    <RoleGuard role="admin">
      <AppShell config={adminNav}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F3F5F1' } }} />
      </AppShell>
    </RoleGuard>
  );
}
