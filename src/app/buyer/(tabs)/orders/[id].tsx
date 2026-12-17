import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BuyerDeliveryCard } from '@/components/buyer/BuyerDeliveryCard';
import { BuyerPage } from '@/components/buyer/BuyerPage';
import { StartChatButton } from '@/components/chat/StartChatButton';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PriceTag } from '@/components/common/PriceTag';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { Timeline } from '@/components/common/Timeline';
import { StatusBadge } from '@/components/common/StatusBadge';
import { canStartTransporterChat } from '@/features/buyer/deliveryAccess';
import { buyerFarmerChatTargetForOrder } from '@/features/buyer/orderChatAccess';
import { cancelBuyerOrder, getBuyerOrder } from '@/features/buyer/orderService';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { useBuyerDelivery } from '@/features/buyer/useBuyerDelivery';
import { confirmTestPayment, initiatePayment, listMyPayments, refundPayment, type PaymentProvider } from '@/features/payments/paymentService';
import * as Crypto from 'expo-crypto';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatMoney } from '@/utils/units';

export default function BuyerOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [cancelled, setCancelled] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [provider, setProvider] = useState<PaymentProvider>('bkash');
  const [paymentMsg, setPaymentMsg] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);

  const order = useQuery({
    queryKey: ['buyer', 'order', id],
    queryFn: () => getBuyerOrder(id),
    enabled: Boolean(id),
  });
  const delivery = useBuyerDelivery(id);
  const payments = useQuery({
    queryKey: ['buyer', 'payments', id],
    queryFn: () => listMyPayments({ limit: 20, offset: 0 }),
    enabled: Boolean(id),
  });
  const paymentForOrder = (payments.data?.items ?? []).find((p) => p.orderId === id) ?? null;

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['buyer', 'order', id] }),
      queryClient.invalidateQueries({ queryKey: ['buyer', 'orders'] }),
    ]);
  };

  const cancel = useMutation({
    mutationFn: () => cancelBuyerOrder(id, reason.trim() || undefined),
    onSuccess: async () => {
      setReason('');
      setCancelled(true);
      setCancelOpen(false);
      await invalidate();
    },
  });

  const startPayment = useMutation({
    mutationFn: async () => {
      setPaymentMsg(null);
      return initiatePayment({ orderId: id, provider, idempotencyKey: Crypto.randomUUID() });
    },
    onSuccess: async (res) => {
      setPaymentMsg(t('buyer.payment.initiated', { reference: res.payment.gatewayReference }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer', 'payments', id] }),
        invalidate(),
      ]);
    },
  });

  const confirmPayment = useMutation({
    mutationFn: async () => {
      if (!paymentForOrder) throw new Error('missing payment');
      setPaymentMsg(null);
      return confirmTestPayment(paymentForOrder.id);
    },
    onSuccess: async (res) => {
      setPaymentMsg(res.idempotent ? t('buyer.payment.alreadyVerified') : t('buyer.payment.verified'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer', 'payments', id] }),
        invalidate(),
      ]);
    },
  });

  const refund = useMutation({
    mutationFn: async () => {
      if (!paymentForOrder) throw new Error('missing payment');
      return refundPayment(paymentForOrder.id, refundReason.trim() || t('buyer.payment.refund'));
    },
    onSuccess: async () => {
      setRefundOpen(false);
      setRefundReason('');
      setPaymentMsg(t('buyer.payment.refunded'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer', 'payments', id] }),
        invalidate(),
      ]);
    },
  });

  if (order.isPending) {
    return (
      <BuyerPage title={t('buyer.orders.detailTitle')}>
        <StateView state="loading" />
      </BuyerPage>
    );
  }
  if (order.isError || !order.data) {
    return (
      <BuyerPage title={t('buyer.orders.detailTitle')}>
        <StateView
          state="error"
          message={t(buyerApiErrorKey((order.error as { code?: string }).code))}
          onRetry={() => void order.refetch()}
        />
      </BuyerPage>
    );
  }

  const data = order.data;
  const canCancel = data.status === 'pending' || data.status === 'accepted';
  const farmerChatInput = buyerFarmerChatTargetForOrder(data.sellerIds);

  return (
    <BuyerPage title={t('buyer.orders.detailTitle')} subtitle={`#${data.id.slice(0, 8)}`}>
      <Card className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <AppText>{t('common.status')}</AppText>
          <StatusBadge status={data.status} />
        </View>
        <AppText variant="caption">
          {formatDateTime(data.createdAt, locale) || t('common.notAvailable')}
        </AppText>
        <AppText variant="label">
          {t('common.price')}: {formatMoney(data.totalAmount, locale, t('common.currency'))}
        </AppText>
        <AppText variant="caption">
          {t('buyer.orders.farmer')}: {data.sellerIds[0]?.slice(0, 8) ?? t('common.notAvailable')}
        </AppText>
      </Card>

      <Card className="gap-2">
        <AppText variant="label">{t('buyer.checkout.deliveryAddress')}</AppText>
        <AppText>{data.deliveryAddress?.addressLine ?? t('common.notAvailable')}</AppText>
        <AppText variant="caption">
          {data.deliveryAddress?.district ?? t('common.notAvailable')} ·{' '}
          {data.deliveryAddress?.phoneNumber ?? t('common.notAvailable')}
        </AppText>
      </Card>

      <BuyerDeliveryCard orderId={data.id} items={data.items} />

      {farmerChatInput ? (
        <StartChatButton input={farmerChatInput} labelKey="chat.startFarmer" />
      ) : null}

      {canStartTransporterChat(data.status, delivery.data?.transporterId) ? (
        <StartChatButton input={{ type: 'buyer_transporter', orderId: data.id }} labelKey="chat.startTransporter" />
      ) : null}

      <Card className="gap-3">
        <AppText variant="label">{t('buyer.payment.title')}</AppText>
        <AppText variant="caption">{t('buyer.payment.subtitle')}</AppText>
        {paymentForOrder ? (
          <View className="gap-1">
            <AppText variant="caption">{t('buyer.payment.statusLabel')}: {paymentForOrder.status}</AppText>
            <AppText variant="caption">{t('buyer.payment.deliveryFee')}: {formatMoney(paymentForOrder.deliveryFee, locale, t('common.currency'))}</AppText>
            <AppText variant="caption">{t('buyer.payment.totalCharge')}: {formatMoney(paymentForOrder.totalCharge, locale, t('common.currency'))}</AppText>
          </View>
        ) : null}
        {data.status === 'accepted' && !paymentForOrder ? (
          <View className="gap-2">
            <AppText variant="caption">{t('buyer.payment.provider')}</AppText>
            <View className="flex-row gap-2">
              {(['bkash', 'nagad'] as PaymentProvider[]).map((p) => (
                <Button key={p} label={t(p === 'bkash' ? 'buyer.payment.providerBkash' : 'buyer.payment.providerNagad')} variant={provider === p ? 'primary' : 'outline'} onPress={() => setProvider(p)} />
              ))}
            </View>
            <Button label={t('buyer.payment.initiate')} onPress={() => startPayment.mutate()} loading={startPayment.isPending} />
          </View>
        ) : null}
        {data.status === 'accepted' && paymentForOrder && paymentForOrder.status !== 'verified' && paymentForOrder.status !== 'refunded' ? (
          <View className="gap-2">
            <AppText variant="caption">{t('buyer.payment.callbackHint')}</AppText>
            <Button label={t('buyer.payment.confirmCallback')} onPress={() => confirmPayment.mutate()} loading={confirmPayment.isPending} />
          </View>
        ) : null}
        {paymentForOrder?.status === 'verified' && data.status === 'paid' ? (
          <View className="gap-2">
            <TextField label={t('buyer.payment.refundReason')} value={refundReason} onChangeText={setRefundReason} />
            <Button label={t('buyer.payment.refund')} variant="danger" onPress={() => setRefundOpen(true)} />
          </View>
        ) : null}
        {data.status !== 'accepted' && !paymentForOrder ? (
          <AppText variant="caption">{t('buyer.payment.notPayable')}</AppText>
        ) : null}
        {paymentMsg ? <AppText variant="caption">{paymentMsg}</AppText> : null}
        {startPayment.isError ? <AppText variant="error">{t(buyerApiErrorKey((startPayment.error as { code?: string }).code))}</AppText> : null}
        {confirmPayment.isError ? <AppText variant="error">{t(buyerApiErrorKey((confirmPayment.error as { code?: string }).code))}</AppText> : null}
        {refund.isError ? <AppText variant="error">{t(buyerApiErrorKey((refund.error as { code?: string }).code))}</AppText> : null}
      </Card>

      <ConfirmDialog
        visible={refundOpen}
        title={t('buyer.payment.refundConfirmTitle')}
        message={t('buyer.payment.refundConfirmBody')}
        confirmLabel={t('buyer.payment.refund')}
        loading={refund.isPending}
        onConfirm={() => refund.mutate()}
        onCancel={() => setRefundOpen(false)}
      />

      <AppText variant="subtitle">{t('farmer.orders.itemsTitle')}</AppText>
      {data.items.map((item) => (
        <Card key={`${item.productId}-${item.sellerId}`} className="gap-1">
          <AppText className="font-semibold">
            {locale === 'bn' ? item.name.bn ?? item.name.en ?? '' : item.name.en ?? item.name.bn ?? ''}
          </AppText>
          <AppText variant="caption">{t('common.quantityValue', { value: item.quantity })}</AppText>
          <PriceTag amount={item.unitPrice} unit={item.unit} variant="caption" className="text-muted" />
        </Card>
      ))}

      {data.rejectionReason ? (
        <Card>
          <AppText variant="label">{t('farmer.orders.rejectionReasonLabel')}</AppText>
          <AppText>{data.rejectionReason}</AppText>
        </Card>
      ) : null}
      {data.cancellationReason ? (
        <Card>
          <AppText variant="label">{t('common.reason')}</AppText>
          <AppText>{data.cancellationReason}</AppText>
        </Card>
      ) : null}

      <Card className="gap-2">
        <AppText variant="label">{t('buyer.orders.historyTitle')}</AppText>
        {data.statusHistory.length === 0 ? (
          <AppText variant="caption">{t('buyer.orders.historyEmpty')}</AppText>
        ) : (
          <Timeline
            entries={data.statusHistory.map((event) => ({
              id: event.id,
              label: t('buyer.orders.historyEntry', {
                from: event.from
                  ? t(`order.status.${event.from}` as TranslationKey)
                  : t('buyer.orders.historyStart'),
                to: t(`order.status.${event.to}` as TranslationKey),
                date: formatDateTime(event.createdAt, locale) || t('common.notAvailable'),
              }),
            }))}
          />
        )}
      </Card>

      {canCancel ? (
        <Card className="gap-3">
          <AppText variant="label">{t('buyer.orders.cancelTitle')}</AppText>
          <AppText variant="caption">{t('buyer.orders.cancelHint')}</AppText>
          <TextField
            label={t('buyer.orders.cancelReasonLabel')}
            value={reason}
            onChangeText={setReason}
            placeholder={t('buyer.orders.cancelReasonPlaceholder')}
            multiline
          />
          {cancel.isError ? (
            <AppText variant="error">{t(buyerApiErrorKey((cancel.error as { code?: string }).code))}</AppText>
          ) : null}
          <Button
            label={t('buyer.orders.cancelAction')}
            variant="danger"
            loading={cancel.isPending}
            onPress={() => setCancelOpen(true)}
          />
        </Card>
      ) : null}
      {cancelled ? (
        <AppText variant="caption">{t('buyer.orders.cancelSuccess')}</AppText>
      ) : null}
      <ConfirmDialog
        visible={cancelOpen}
        title={t('buyer.orders.cancelConfirmTitle')}
        message={t('buyer.orders.cancelConfirmMessage')}
        confirmLabel={t('buyer.orders.cancelAction')}
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setCancelOpen(false)}
      />
    </BuyerPage>
  );
}
