import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import {
  evaluateAdminGroupPurchases,
  listAdminAuditLogs,
  recomputeAdminReputations,
} from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { formatDateTime, formatNumber } from '@/utils/units';

export default function AdminSecurityScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);

  const audit = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: () => listAdminAuditLogs({ limit: 100 }),
  });

  const onMaintenanceSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] });
  };

  const recompute = useMutation({
    mutationFn: recomputeAdminReputations,
    onSuccess: async (result) => {
      setMaintenanceMessage(
        t('admin.security.recomputeResult', {
          value: formatNumber(result.recomputed ?? 0, locale),
        }),
      );
      await onMaintenanceSuccess();
    },
  });

  const evaluate = useMutation({
    mutationFn: evaluateAdminGroupPurchases,
    onSuccess: async (result) => {
      setMaintenanceMessage(
        t('admin.security.evaluateResult', {
          value: formatNumber(result.evaluated ?? 0, locale),
        }),
      );
      await onMaintenanceSuccess();
    },
  });

  const actionError = (recompute.error ?? evaluate.error) as { code?: string } | null;

  return (
    <AdminPage
      title={t('admin.security.title')}
      subtitle={t('admin.security.subtitle')}
      onRefresh={() => void audit.refetch()}
      refreshing={audit.isFetching && !audit.isPending}
    >
      <Card className="gap-2 border-primary/15 bg-primary-soft">
        <AppText variant="caption" className="text-primary-dark">
          {t('admin.security.backendOnly')}
        </AppText>
      </Card>

      <Card className="gap-3">
        <AppText variant="sectionTitle">{t('admin.security.maintenanceTitle')}</AppText>
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('admin.security.recomputeReputations')}
            variant="outline"
            loading={recompute.isPending}
            onPress={() => {
              setMaintenanceMessage(null);
              recompute.mutate();
            }}
          />
          <Button
            label={t('admin.security.evaluateGroups')}
            variant="outline"
            loading={evaluate.isPending}
            onPress={() => {
              setMaintenanceMessage(null);
              evaluate.mutate();
            }}
          />
        </View>
        {maintenanceMessage ? <AppText variant="caption">{maintenanceMessage}</AppText> : null}
        {actionError ? (
          <AppText variant="error">{t(adminApiErrorKey(actionError.code))}</AppText>
        ) : null}
      </Card>

      {audit.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="75%" />
          <Skeleton height={18} width="60%" />
        </Card>
      ) : null}
      {audit.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((audit.error as { code?: string }).code))}
          onRetry={() => void audit.refetch()}
        />
      ) : null}
      {!audit.isPending && !audit.isError && audit.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.security.empty')} />
      ) : null}

      {audit.data?.items.map((log) => (
        <Card key={log.id} className="gap-1.5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <AppText variant="label">{log.action}</AppText>
            <AppText variant="caption">{formatDateTime(log.createdAt, locale)}</AppText>
          </View>
          <AppText variant="caption">
            {t('admin.security.target')}: {log.targetType} / {log.targetId.slice(0, 8)}
          </AppText>
          <AppText variant="caption">
            {t('admin.security.actor')}: {log.actorId.slice(0, 8)}
          </AppText>
          {log.details ? <AppText variant="caption">{log.details}</AppText> : null}
        </Card>
      ))}
    </AdminPage>
  );
}
