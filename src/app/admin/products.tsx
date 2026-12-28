import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminPage } from '@/components/admin/AdminPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { TextField } from '@/components/common/TextField';
import { listAdminProducts, moderateProduct } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import type { AdminProduct } from '@/features/admin/schema';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatMoney, formatNumber } from '@/utils/units';

type ModerationAction = 'approved' | 'hidden' | 'rejected';

export default function AdminProductsScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminProduct | null>(null);
  const [action, setAction] = useState<ModerationAction | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const products = useQuery({
    queryKey: ['admin', 'products', { search }],
    queryFn: () => listAdminProducts({ search: search || undefined, limit: 100 }),
  });

  const moderation = useMutation({
    mutationFn: ({
      productId,
      status,
      reason: note,
    }: {
      productId: string;
      status: ModerationAction;
      reason?: string;
    }) => moderateProduct(productId, status, note),
    onSuccess: async () => {
      setSelected(null);
      setAction(null);
      setReason('');
      setReasonError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] }),
      ]);
    },
  });

  const start = (product: AdminProduct, status: ModerationAction) => {
    setReasonError('');
    if (status !== 'approved' && reason.trim().length < 3) {
      setSelected(product);
      setAction(status);
      setReasonError(t('admin.validation.reasonRequired'));
      return;
    }
    moderation.mutate({
      productId: product.productId,
      status,
      ...(status === 'approved' ? {} : { reason: reason.trim() }),
    });
  };

  const actionError = moderation.error as { code?: string } | null;

  return (
    <AdminPage
      title={t('admin.products.title')}
      subtitle={t('admin.products.subtitle')}
      onRefresh={() => void products.refetch()}
      refreshing={products.isFetching && !products.isPending}
    >
      <Card>
        <TextField
          label={t('admin.products.searchLabel')}
          placeholder={t('admin.products.searchPlaceholder')}
          value={search}
          onChangeText={setSearch}
          accessibilityLabel={t('admin.products.searchLabel')}
        />
      </Card>

      {products.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="75%" />
          <Skeleton height={18} width="60%" />
        </Card>
      ) : null}
      {products.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((products.error as { code?: string }).code))}
          onRetry={() => void products.refetch()}
        />
      ) : null}
      {actionError ? <AppText variant="error">{t(adminApiErrorKey(actionError.code))}</AppText> : null}
      {!products.isPending && !products.isError && products.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.products.empty')} />
      ) : null}

      {products.data?.items.map((product) => (
        <Card key={product.productId} className="gap-3">
          <AppText variant="cardTitle">{product.name}</AppText>
          <AppText variant="caption">
            {t('admin.product.category')}: {product.category}
          </AppText>
          <AppText variant="caption">
            {t('admin.product.price')}:{' '}
            {formatMoney(product.price, locale, t('common.currency'))} · {t('admin.product.stock')}:{' '}
            {formatNumber(product.stock, locale)}
          </AppText>
          <View className="flex-row flex-wrap gap-2">
            <StatusBadge status={product.status} kind="product" />
            <StatusBadge status={product.moderation.status} kind="moderation" />
          </View>
          {product.moderation.reason ? (
            <AppText variant="caption">
              {t('admin.product.reason')}: {product.moderation.reason}
            </AppText>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button label={t('admin.moderation.approve')} onPress={() => start(product, 'approved')} />
            <Button
              label={t('admin.moderation.hide')}
              variant="outline"
              onPress={() => start(product, 'hidden')}
            />
            <Button
              label={t('admin.moderation.reject')}
              variant="danger"
              onPress={() => start(product, 'rejected')}
            />
          </View>
        </Card>
      ))}

      {selected && action ? (
        <Card className="gap-3">
          <AppText variant="sectionTitle">{t('admin.moderation.reasonTitle')}</AppText>
          <AppText variant="caption">
            {t('admin.moderation.reasonFor', { name: selected.name })}
          </AppText>
          <TextField
            label={t('admin.moderation.reasonLabel')}
            value={reason}
            onChangeText={(value) => {
              setReason(value);
              setReasonError('');
            }}
            multiline
            error={reasonError}
            accessibilityLabel={t('admin.moderation.reasonLabel')}
          />
          <View className="flex-row flex-wrap gap-2">
            <View className="flex-1">
              <Button
                label={t(`admin.moderation.${action}` as TranslationKey)}
                variant={action === 'approved' ? 'primary' : 'danger'}
                loading={moderation.isPending}
                onPress={() =>
                  moderation.mutate({
                    productId: selected.productId,
                    status: action,
                    ...(action === 'approved' ? {} : { reason: reason.trim() }),
                  })
                }
              />
            </View>
            <View className="flex-1">
              <Button
                label={t('common.cancel')}
                variant="outline"
                onPress={() => {
                  setSelected(null);
                  setAction(null);
                  setReason('');
                  setReasonError('');
                }}
              />
            </View>
          </View>
        </Card>
      ) : null}
    </AdminPage>
  );
}
