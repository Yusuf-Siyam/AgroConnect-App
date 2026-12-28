import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { listAdminUsers, setUserVerification } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import type { AdminUser } from '@/features/admin/schema';
import { useTranslation, type TranslationKey } from '@/i18n';

const ROLES = ['farmer', 'buyer', 'transporter', 'admin'] as const;

export default function AdminUsersScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<(typeof ROLES)[number] | undefined>();
  const [verified, setVerified] = useState<boolean | undefined>();
  const [pendingUnverify, setPendingUnverify] = useState<AdminUser | null>(null);

  const users = useQuery({
    queryKey: ['admin', 'users', { search, role, verified }],
    queryFn: () =>
      listAdminUsers({ search: search || undefined, role, verified, limit: 100 }),
  });

  const verification = useMutation({
    mutationFn: ({ uid, value }: { uid: string; value: boolean }) => setUserVerification(uid, value),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    },
  });

  const actionError = verification.error as { code?: string } | null;

  return (
    <AdminPage
      title={t('admin.users.title')}
      subtitle={t('admin.users.subtitle')}
      onRefresh={() => void users.refetch()}
      refreshing={users.isFetching && !users.isPending}
    >
      <Card className="gap-4">
        <TextField
          label={t('admin.users.searchLabel')}
          placeholder={t('admin.users.searchPlaceholder')}
          value={search}
          onChangeText={setSearch}
          accessibilityLabel={t('admin.users.searchLabel')}
        />
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('common.all')}
            variant={role === undefined ? 'primary' : 'outline'}
            onPress={() => setRole(undefined)}
          />
          {ROLES.map((value) => (
            <Button
              key={value}
              label={t(`admin.role.${value}` as TranslationKey)}
              variant={role === value ? 'primary' : 'outline'}
              onPress={() => setRole(value)}
            />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('common.all')}
            variant={verified === undefined ? 'primary' : 'outline'}
            onPress={() => setVerified(undefined)}
          />
          <Button
            label={t('admin.user.verified')}
            variant={verified === true ? 'primary' : 'outline'}
            onPress={() => setVerified(true)}
          />
          <Button
            label={t('admin.user.unverified')}
            variant={verified === false ? 'primary' : 'outline'}
            onPress={() => setVerified(false)}
          />
        </View>
      </Card>

      {users.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="70%" />
          <Skeleton height={18} width="85%" />
        </Card>
      ) : null}
      {users.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((users.error as { code?: string }).code))}
          onRetry={() => void users.refetch()}
        />
      ) : null}
      {actionError ? <AppText variant="error">{t(adminApiErrorKey(actionError.code))}</AppText> : null}
      {!users.isPending && !users.isError && users.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.users.empty')} />
      ) : null}

      {users.data?.items.map((user) => (
        <Card key={user.uid} className="gap-2">
          <AppText variant="cardTitle">{user.displayName || t('common.notAvailable')}</AppText>
          <AppText variant="caption">
            {t('admin.role.label')}: {t(`admin.role.${user.role}` as TranslationKey)}
          </AppText>
          {user.district ? (
            <AppText variant="caption">
              {t('admin.user.district')}: {user.district}
            </AppText>
          ) : null}
          <AppText variant="caption">
            {t('admin.user.verification')}:{' '}
            {t(user.isVerified ? 'admin.user.verified' : 'admin.user.unverified')}
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t(user.isVerified ? 'admin.user.unverify' : 'admin.user.verify')}
              variant={user.isVerified ? 'danger' : 'primary'}
              loading={verification.isPending && verification.variables?.uid === user.uid}
              onPress={() => {
                if (user.isVerified) setPendingUnverify(user);
                else verification.mutate({ uid: user.uid, value: true });
              }}
            />
          </View>
        </Card>
      ))}

      <ConfirmDialog
        visible={pendingUnverify !== null}
        title={t('admin.user.unverifyConfirmTitle')}
        message={t('admin.user.unverifyConfirmMessage')}
        confirmLabel={t('admin.user.unverify')}
        loading={verification.isPending}
        onCancel={() => setPendingUnverify(null)}
        onConfirm={() => {
          if (!pendingUnverify) return;
          verification.mutate(
            { uid: pendingUnverify.uid, value: false },
            { onSuccess: () => setPendingUnverify(null) },
          );
        }}
      />
    </AdminPage>
  );
}
