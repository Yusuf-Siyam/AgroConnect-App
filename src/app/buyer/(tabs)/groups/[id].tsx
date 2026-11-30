import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Screen } from '@/components/common/Screen';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Toast } from '@/components/common/Toast';
import { getGroupPurchase, joinGroupPurchase, leaveGroupPurchase, type GroupPurchase } from '@/features/buyer/groupService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime } from '@/utils/units';

export default function BuyerGroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useTranslation();
  const [group, setGroup] = useState<GroupPurchase | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!id) return;
      try {
        const next = await getGroupPurchase(id);
        if (active) setGroup(next);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  const onJoin = async () => {
    if (!id) return;
    setJoining(true);
    try {
      const res = await joinGroupPurchase(id);
      setGroup(res.group);
      setToast({ message: t('buyer.groups.joined'), tone: 'success' });
    } catch {
      setToast({ message: t('buyer.groups.joinError'), tone: 'error' });
    } finally {
      setJoining(false);
    }
  };

  const onLeave = async () => {
    if (!id) return;
    setLeaving(true);
    try {
      const next = await leaveGroupPurchase(id);
      setGroup(next);
      setToast({ message: t('buyer.groups.left'), tone: 'success' });
    } catch {
      setToast({ message: t('buyer.groups.leaveError'), tone: 'error' });
    } finally {
      setLeaving(false);
      setLeaveOpen(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <Skeleton height={32} />
        <View className="h-3" />
        <Skeleton height={160} />
      </Screen>
    );
  }
  if (!group) return <Screen><AppText>{t('buyer.groups.notFound')}</AppText></Screen>;

  const progress = group.targetQuantity > 0 ? Math.min(1, group.committedQuantity / group.targetQuantity) : 0;

  return (
    <Screen scroll>
      <AppText variant="title">{t('buyer.groups.detailTitle')}</AppText>
      <Card className="mt-4">
        <View className="flex-row items-center gap-2">
          <AppText variant="label">{t('buyer.groups.status')}</AppText>
          <StatusBadge status={group.status} kind="group" />
        </View>
        <AppText className="text-sm text-gray-600 mt-2">{t('buyer.groups.discount', { percent: group.discountPercent })}</AppText>
        <AppText className="text-sm text-gray-600 mt-1">
          {t('buyer.groups.perParticipant', {
            qty: group.quantityPerParticipant,
            unit: t(`unit.${group.unit}` as TranslationKey),
          })}
        </AppText>
        <AppText className="text-sm text-gray-600 mt-1">
          {t('buyer.groups.deadline', {
            date: formatDateTime(group.deadline, locale, { dateOnly: true }) || t('common.notAvailable'),
          })}
        </AppText>
        <View className="mt-3 h-2 bg-gray-200 rounded-full overflow-hidden">
          <View className="h-2 bg-primary-600" style={{ width: `${progress * 100}%` }} />
        </View>
        <AppText className="text-xs text-gray-600 mt-2">
          {t('buyer.groups.progress', {
            committed: group.committedQuantity,
            target: group.targetQuantity,
            unit: t(`unit.${group.unit}` as TranslationKey),
          })}
        </AppText>
        <AppText className="text-xs text-gray-600 mt-1">{t('buyer.groups.participants', { count: group.participantCount, max: group.maxParticipants })}</AppText>
        {group.myParticipant ? (
          <AppText className="text-xs text-green-700 mt-2">
            {t('buyer.groups.joinedQty', {
              qty: group.myParticipant.quantity,
              unit: t(`unit.${group.unit}` as TranslationKey),
            })}
          </AppText>
        ) : null}
        {group.status === 'failed' && group.failureReason === 'stock_unavailable' ? (
          <AppText className="text-xs text-red-600 mt-2">{t('buyer.groups.failureStockUnavailable')}</AppText>
        ) : null}
      </Card>
      {group.status === 'open' && !group.myParticipant ? (
        <Button className="mt-4" label={joining ? t('common.loading') : t('buyer.groups.join')} onPress={() => void onJoin()} disabled={joining} />
      ) : null}
      {group.status === 'open' && group.myParticipant ? (
        <Button variant="outline" className="mt-3" label={t('buyer.groups.leave')} loading={leaving} onPress={() => setLeaveOpen(true)} disabled={leaving} />
      ) : null}
      <ConfirmDialog
        visible={leaveOpen}
        title={t('buyer.groups.leaveConfirmTitle')}
        message={t('buyer.groups.leaveConfirmMessage')}
        confirmLabel={t('buyer.groups.leave')}
        loading={leaving}
        onConfirm={() => void onLeave()}
        onCancel={() => setLeaveOpen(false)}
      />
      <Toast
        visible={toast !== null}
        message={toast?.message ?? null}
        tone={toast?.tone ?? 'success'}
        onDismiss={() => setToast(null)}
      />
    </Screen>
  );
}
