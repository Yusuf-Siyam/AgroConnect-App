import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { listAdminPayments } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/units';

const STATUSES = ['initiated', 'verification_pending', 'verified', 'failed', 'refunded'] as const;

export default function AdminPaymentsScreen() {
  const { t, locale } = useTranslation();
  const [status, setStatus] = useState<(typeof STATUSES)[number] | undefined>();

  const payments = useQuery({
    queryKey: ['admin', 'payments', { status }],
    queryFn: () => listAdminPayments({ status, limit: 100 }),
  });

  const summary = payments.data?.summary;
  const rows = summary
    ? [
        {
          label: t('admin.payments.totalCount'),
          value: formatNumber(summary.totalCount, locale),
        },
        {
          label: t('admin.payments.verifiedCount'),
          value: formatNumber(summary.verifiedCount, locale),
        },
        {
          label: t('admin.payments.verifiedAmount'),
          value: formatMoney(summary.verifiedAmount, locale, t('common.currency')),
        },
        {
          label: t('admin.payments.refundedCount'),
          value: formatNumber(summary.refundedCount, locale),
        },
        {
          label: t('admin.payments.refundedAmount'),
          value: formatMoney(summary.refundedAmount, locale, t('common.currency')),
        },
        {
          label: t('admin.payments.failedCount'),
          value: formatNumber(summary.failedCount, locale),
        },
      ]
    : [];

  return (
    <AdminPage
      title={t('admin.payments.title')}
      subtitle={t('admin.payments.subtitle')}
      onRefresh={() => void payments.refetch()}
      refreshing={payments.isFetching && !payments.isPending}
    >
      <Card className="flex-row flex-wrap gap-2">
        <Button
          label={t('common.all')}
          variant={status === undefined ? 'primary' : 'outline'}
          onPress={() => setStatus(undefined)}
        />
        {STATUSES.map((value) => (
          <Button
            key={value}
            label={t(`admin.payment.status.${value}` as TranslationKey)}
            variant={status === value ? 'primary' : 'outline'}
            onPress={() => setStatus(value)}
          />
        ))}
      </Card>

      {payments.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="75%" />
          <Skeleton height={18} width="60%" />
        </Card>
      ) : null}
      {payments.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((payments.error as { code?: string }).code))}
          onRetry={() => void payments.refetch()}
        />
      ) : null}

      {rows.length > 0 ? (
        <Card className="gap-3">
          <AppText variant="sectionTitle">{t('admin.payments.summary')}</AppText>
          {rows.map((row) => (
            <View key={row.label} className="flex-row items-center justify-between gap-3 py-1.5">
              <AppText variant="caption">{row.label}</AppText>
              <AppText variant="label">{row.value}</AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {!payments.isPending && !payments.isError && payments.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.payments.empty')} />
      ) : null}

      {payments.data?.items.map((payment) => (
        <Card key={payment.id} className="gap-2">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <AppText variant="cardTitle">#{payment.id.slice(0, 8)}</AppText>
            <StatusBadge status={payment.status} kind="payment" />
          </View>
          <AppText variant="caption">
            {t('admin.payment.order')}: #{payment.orderId.slice(0, 8)}
          </AppText>
          <AppText variant="caption">
            {t('admin.payment.buyer')}: {payment.buyerId.slice(0, 8)}
          </AppText>
          <AppText variant="caption">
            {t('admin.payment.provider')}:{' '}
            {t(`admin.payment.provider.${payment.provider}` as TranslationKey)}
          </AppText>
          <AppText variant="caption">
            {t('admin.payment.amount')}:{' '}
            {formatMoney(payment.amount, locale, t('common.currency'))} ·{' '}
            {t('admin.payment.totalCharge')}:{' '}
            {formatMoney(payment.totalCharge, locale, t('common.currency'))}
          </AppText>
          <AppText variant="caption">{formatDateTime(payment.createdAt, locale)}</AppText>
        </Card>
      ))}
    </AdminPage>
  );
}
