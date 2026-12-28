import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { listAdminCommissions } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { formatDateTime, formatMoney } from '@/utils/units';

export default function AdminCommissionsScreen() {
  const { t, locale } = useTranslation();
  const commissions = useQuery({
    queryKey: ['admin', 'commissions'],
    queryFn: () => listAdminCommissions({ limit: 100 }),
  });

  const totals = commissions.data?.totals;
  const rows = totals
    ? [
        {
          label: t('admin.commissions.totalDeliveryFee'),
          value: formatMoney(totals.deliveryFee, locale, t('common.currency')),
        },
        {
          label: t('admin.commissions.totalCommission'),
          value: formatMoney(totals.commission, locale, t('common.currency')),
        },
        {
          label: t('admin.commissions.totalNetAmount'),
          value: formatMoney(totals.netAmount, locale, t('common.currency')),
        },
      ]
    : [];

  return (
    <AdminPage
      title={t('admin.commissions.title')}
      subtitle={t('admin.commissions.subtitle')}
      onRefresh={() => void commissions.refetch()}
      refreshing={commissions.isFetching && !commissions.isPending}
    >
      {commissions.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="75%" />
          <Skeleton height={18} width="60%" />
        </Card>
      ) : null}
      {commissions.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((commissions.error as { code?: string }).code))}
          onRetry={() => void commissions.refetch()}
        />
      ) : null}

      {rows.length > 0 ? (
        <Card className="gap-3">
          <AppText variant="sectionTitle">{t('admin.commissions.summary')}</AppText>
          {rows.map((row) => (
            <View key={row.label} className="flex-row items-center justify-between gap-3 py-1.5">
              <AppText variant="caption">{row.label}</AppText>
              <AppText variant="label">{row.value}</AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {!commissions.isPending && !commissions.isError && commissions.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.commissions.empty')} />
      ) : null}

      {commissions.data?.items.map((record) => (
        <Card key={record.id} className="gap-2">
          <AppText variant="cardTitle">#{record.orderId.slice(0, 8)}</AppText>
          <AppText variant="caption">
            {t('admin.commission.transporter')}: {record.transporterId.slice(0, 8)}
          </AppText>
          <AppText variant="caption">
            {t('admin.commission.deliveryFee')}:{' '}
            {formatMoney(record.deliveryFee, locale, t('common.currency'))} ·{' '}
            {t('admin.commission.commission')}:{' '}
            {formatMoney(record.commission, locale, t('common.currency'))}
          </AppText>
          <AppText variant="caption">
            {t('admin.commission.netAmount')}:{' '}
            {formatMoney(record.netAmount, locale, t('common.currency'))}
          </AppText>
          <AppText variant="caption">{formatDateTime(record.createdAt, locale)}</AppText>
        </Card>
      ))}
    </AdminPage>
  );
}
