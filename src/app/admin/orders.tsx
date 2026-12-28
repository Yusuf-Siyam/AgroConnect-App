import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { listAdminOrders } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/utils/units';

export default function AdminOrdersScreen() {
  const { t, locale } = useTranslation();
  const orders = useQuery({ queryKey: ['admin', 'orders'], queryFn: () => listAdminOrders({ limit: 100 }) });

  return (
    <AdminPage
      title={t('admin.orders.title')}
      subtitle={t('admin.orders.subtitle')}
      onRefresh={() => void orders.refetch()}
      refreshing={orders.isFetching && !orders.isPending}
    >
      {orders.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="75%" />
          <Skeleton height={18} width="60%" />
        </Card>
      ) : null}
      {orders.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((orders.error as { code?: string }).code))}
          onRetry={() => void orders.refetch()}
        />
      ) : null}
      {!orders.isPending && !orders.isError && orders.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.orders.empty')} />
      ) : null}

      {orders.data?.items.map((order) => (
        <Card key={order.id} className="gap-2">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <AppText variant="cardTitle">#{order.id.slice(0, 8)}</AppText>
            <StatusBadge status={order.status} kind="order" />
          </View>
          <AppText variant="caption">
            {t('admin.order.items')}: {order.items.length}
          </AppText>
          <AppText variant="caption">
            {t('admin.order.total')}: {formatMoney(order.totalAmount, locale, t('common.currency'))}
          </AppText>
          <AppText variant="caption">
            {t('admin.order.buyer')}: {order.buyerId.slice(0, 8)}
          </AppText>
        </Card>
      ))}
    </AdminPage>
  );
}
