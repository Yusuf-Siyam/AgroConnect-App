import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { StitchTrack } from '@/components/common/StitchTrack';
import { TextField } from '@/components/common/TextField';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { harvestMonthKey } from '@/features/farmer/harvestSchemas';
import {
  deleteHarvestRecord,
  listHarvestRecords,
  setHarvestRecordStatus,
} from '@/features/farmer/harvestService';
import {
  HARVEST_STATUSES,
  type HarvestRecord,
  type HarvestStatus,
} from '@/features/farmer/harvestTypes';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';

const NEXT_STATUS: Partial<Record<HarvestStatus, HarvestStatus>> = {
  planned: 'growing',
  growing: 'ready',
  ready: 'harvested',
};

const NEXT_LABEL: Partial<Record<HarvestStatus, TranslationKey>> = {
  planned: 'farmer.harvest.setGrowing',
  growing: 'farmer.harvest.setReady',
  ready: 'farmer.harvest.setHarvested',
};

const STATUS_INDEX: Record<HarvestStatus, number> = {
  planned: 0,
  growing: 1,
  ready: 2,
  harvested: 3,
};

function monthLabel(monthKey: string, locale: 'bn' | 'en') {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

function HarvestEntryCard({
  record,
  locale,
  t,
  onEdit,
  onAdvance,
  onDelete,
  busy,
}: {
  record: HarvestRecord;
  locale: 'bn' | 'en';
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  onEdit: () => void;
  onAdvance?: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const next = NEXT_STATUS[record.status];
  const steps = HARVEST_STATUSES.map((s) => ({ key: s, label: t(`harvest.status.${s}` as TranslationKey) }));
  const dateLabel = formatDateTime(record.expectedHarvestDate, locale, { dateOnly: true }) || t('farmer.harvest.noDate');

  return (
    <Card className="gap-4 p-4">
      <View className="flex-row flex-wrap items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
            {record.crop}
          </AppText>
          <AppText variant="caption">
            {t('farmer.harvest.expectedHarvestDate')}: {dateLabel}
          </AppText>
        </View>
        <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: record.status === 'ready' ? theme.colors.holudTint : '#E3F1E9', borderWidth: 1, borderColor: record.status === 'ready' ? '#F4E2A8' : '#CBE3D6' }}>
          <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>
            {t(`harvest.status.${record.status}` as TranslationKey)}
          </AppText>
        </View>
      </View>

      <StitchTrack steps={steps} currentIndex={STATUS_INDEX[record.status]} color={theme.colors.primary} compact />

      <View className="flex-row flex-wrap gap-x-4 gap-y-1">
        <AppText variant="caption">{t('farmer.harvest.sowingDate')}: {formatDateTime(record.sowingDate, locale, { dateOnly: true }) || record.sowingDate}</AppText>
        <AppText variant="caption">{t('farmer.harvest.expectedQuantity')}: {formatNumber(record.expectedQuantity, locale)} {t(`unit.${record.unit}` as TranslationKey)}</AppText>
      </View>
      {record.actualHarvestDate ? (
        <AppText variant="caption">{t('farmer.harvest.actualHarvestDate')}: {formatDateTime(record.actualHarvestDate, locale, { dateOnly: true }) || record.actualHarvestDate}</AppText>
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        <View className="min-w-[120px] flex-1">
          <Button label={t('farmer.harvest.editAction')} variant="outline" onPress={onEdit} />
        </View>
        {next && NEXT_LABEL[next] ? (
          <View className="min-w-[140px] flex-1">
            <Button label={t(NEXT_LABEL[next]!)} variant="secondary" loading={busy} disabled={busy} onPress={onAdvance ?? (() => {})} />
          </View>
        ) : null}
        <View className="min-w-[110px]">
          <Button label={t('farmer.harvest.deleteAction')} variant="danger" disabled={busy} onPress={onDelete} />
        </View>
      </View>
    </Card>
  );
}

export default function HarvestCalendarScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [status, setStatus] = useState<HarvestStatus | undefined>();
  const [crop, setCrop] = useState('');

  const records = useQuery({
    queryKey: ['farmer', 'harvest-records', status, crop],
    queryFn: () =>
      listHarvestRecords({
        status,
        crop: crop.trim() || undefined,
        limit: 100,
        offset: 0,
      }),
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['farmer', 'harvest-records'] });
  };

  const advance = useMutation({
    mutationFn: ({ record, next }: { record: HarvestRecord; next: HarvestStatus }) =>
      setHarvestRecordStatus(record.id, {
        status: next,
        ...(next === 'harvested' && !record.actualHarvestDate
          ? { actualHarvestDate: new Date().toISOString().slice(0, 10) }
          : {}),
      }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: deleteHarvestRecord,
    onSuccess: invalidate,
  });

  const actionError = advance.error ?? remove.error;
  const groups = useMemo(() => {
    const byMonth = new Map<string, HarvestRecord[]>();
    for (const record of records.data?.items ?? []) {
      const key = harvestMonthKey(record.expectedHarvestDate);
      byMonth.set(key, [...(byMonth.get(key) ?? []), record]);
    }
    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, items]) => ({ month, items }));
  }, [records.data]);

  const byStage = useMemo(() => {
    const items = records.data?.items ?? [];
    return HARVEST_STATUSES.map((s) => ({ status: s, items: items.filter((r) => r.status === s) }));
  }, [records.data]);

  return (
    <FarmerPage
      title={t('farmer.harvest.title')}
      subtitle={t('farmer.harvest.subtitle')}
      action={<Button label={t('farmer.harvest.addAction')} onPress={() => router.push('/farmer/harvest/new' as Href)} />}
    >
      <TextField label={t('farmer.harvest.crop')} placeholder={t('farmer.harvest.searchPlaceholder')} value={crop} onChangeText={setCrop} />
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('farmer.harvest.statusAll')} variant={status === undefined ? 'primary' : 'outline'} onPress={() => setStatus(undefined)} />
        {HARVEST_STATUSES.map((value) => (
          <Button key={value} label={t(`harvest.status.${value}` as TranslationKey)} variant={status === value ? 'primary' : 'outline'} onPress={() => setStatus(value)} />
        ))}
      </View>

      {actionError ? <AppText variant="error">{t(farmerApiErrorKey((actionError as { code?: string }).code))}</AppText> : null}
      {records.isPending ? <StateView state="loading" /> : null}
      {records.isError ? <StateView state="error" message={t(farmerApiErrorKey((records.error as { code?: string }).code))} onRetry={() => void records.refetch()} /> : null}
      {!records.isPending && !records.isError && (records.data?.items.length ?? 0) === 0 ? (
        <StateView state="empty" title={t('farmer.harvest.emptyTitle')} message={t('farmer.harvest.emptyMessage')} />
      ) : null}

      {isDesktop && !status && (records.data?.items.length ?? 0) > 0 ? (
        <View className="flex-row items-start gap-3">
          {byStage.map((col) => (
            <View key={col.status} className="min-w-0 flex-1 gap-3">
              <View className="rounded-card border border-line bg-surface px-4 py-3">
                <View className="flex-row items-center justify-between gap-2">
                  <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 16, lineHeight: 24, color: theme.colors.neel }}>
                    {t(`harvest.status.${col.status}` as TranslationKey)}
                  </AppText>
                  <View className="rounded-full bg-surface-muted px-2.5 py-1">
                    <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.muted }}>{formatNumber(col.items.length, locale)}</AppText>
                  </View>
                </View>
              </View>
              {col.items.length === 0 ? (
                <Card className="gap-2 p-4">
                  <AppText variant="caption">{t('state.emptyTitle')}</AppText>
                </Card>
              ) : col.items.map((record) => {
                const next = NEXT_STATUS[record.status];
                return (
                  <HarvestEntryCard
                    key={record.id}
                    record={record}
                    locale={locale}
                    t={t}
                    busy={advance.isPending || remove.isPending}
                    onEdit={() => router.push({ pathname: '/farmer/harvest/[id]', params: { id: record.id } } as unknown as Href)}
                    onAdvance={next ? () => advance.mutate({ record, next }) : undefined}
                    onDelete={() => Alert.alert(t('farmer.harvest.deleteConfirmTitle'), t('farmer.harvest.deleteConfirmMessage'), [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.delete'), style: 'destructive', onPress: () => remove.mutate(record.id) },
                    ])}
                  />
                );
              })}
            </View>
          ))}
        </View>
      ) : null}

      {(!isDesktop || status) ? groups.map((group) => (
        <View key={group.month} className="gap-3">
          <View className="flex-row items-center gap-3">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.colors.primary }} />
            <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
              {monthLabel(group.month, locale)}
            </AppText>
            <View className="h-px flex-1 bg-line" />
          </View>
          {group.items.map((record) => {
            const next = NEXT_STATUS[record.status];
            return (
              <HarvestEntryCard
                key={record.id}
                record={record}
                locale={locale}
                t={t}
                busy={advance.isPending || remove.isPending}
                onEdit={() => router.push({ pathname: '/farmer/harvest/[id]', params: { id: record.id } } as unknown as Href)}
                onAdvance={next ? () => advance.mutate({ record, next }) : undefined}
                onDelete={() => Alert.alert(t('farmer.harvest.deleteConfirmTitle'), t('farmer.harvest.deleteConfirmMessage'), [
                  { text: t('common.cancel'), style: 'cancel' },
                  { text: t('common.delete'), style: 'destructive', onPress: () => remove.mutate(record.id) },
                ])}
              />
            );
          })}
        </View>
      )) : null}
    </FarmerPage>
  );
}
