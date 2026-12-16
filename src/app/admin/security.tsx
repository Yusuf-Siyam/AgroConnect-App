import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { listAdminAuditLogs } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { formatDateTime } from '@/utils/units';

export default function AdminSecurityScreen() {
  const { t, locale } = useTranslation();
  const audit = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: () => listAdminAuditLogs({ limit: 100 }),
  });

  return (
    <AdminPage title={t('admin.security.title')} subtitle={t('admin.security.subtitle')}>
      <Card className="gap-2 border-primary/15 bg-primary-soft">
        <AppText variant="caption" className="text-primary-dark">
          {t('admin.security.backendOnly')}
        </AppText>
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
