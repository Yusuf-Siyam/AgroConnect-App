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
import { listAdminReports, updateReportStatus } from '@/features/admin/adminService';
import { adminApiErrorKey } from '@/features/admin/errorMessages';
import type { Report } from '@/features/admin/schema';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime } from '@/utils/units';

type ReportAction = 'in_review' | 'resolved' | 'dismissed';
const STATUSES = ['open', 'in_review', 'resolved', 'dismissed'] as const;

export default function AdminReportsScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<(typeof STATUSES)[number] | undefined>();
  const [selected, setSelected] = useState<Report | null>(null);
  const [action, setAction] = useState<ReportAction | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');

  const reports = useQuery({
    queryKey: ['admin', 'reports', { status }],
    queryFn: () => listAdminReports({ status, limit: 100 }),
  });

  const update = useMutation({
    mutationFn: ({
      reportId,
      status: next,
      note: noteText,
    }: {
      reportId: string;
      status: ReportAction;
      note?: string;
    }) => updateReportStatus(reportId, next, note),
    onSuccess: async () => {
      setSelected(null);
      setAction(null);
      setNote('');
      setNoteError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'audit'] }),
      ]);
    },
  });

  const begin = (report: Report, next: ReportAction) => {
    setNoteError('');
    if (next !== 'in_review' && note.trim().length < 10) {
      setSelected(report);
      setAction(next);
      setNoteError(t('admin.validation.noteRequired'));
      return;
    }
    update.mutate({
      reportId: report.id,
      status: next,
      ...(next === 'in_review' ? {} : { note: note.trim() }),
    });
  };

  const actionError = update.error as { code?: string } | null;

  return (
    <AdminPage
      title={t('admin.reports.title')}
      subtitle={t('admin.reports.subtitle')}
      onRefresh={() => void reports.refetch()}
      refreshing={reports.isFetching && !reports.isPending}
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
            label={t(`admin.report.status.${value}` as TranslationKey)}
            variant={status === value ? 'primary' : 'outline'}
            onPress={() => setStatus(value)}
          />
        ))}
      </Card>

      {reports.isPending ? (
        <Card className="gap-3">
          <Skeleton height={18} />
          <Skeleton height={18} width="80%" />
          <Skeleton height={18} width="65%" />
        </Card>
      ) : null}
      {reports.isError ? (
        <StateView
          state="error"
          message={t(adminApiErrorKey((reports.error as { code?: string }).code))}
          onRetry={() => void reports.refetch()}
        />
      ) : null}
      {actionError ? <AppText variant="error">{t(adminApiErrorKey(actionError.code))}</AppText> : null}
      {!reports.isPending && !reports.isError && reports.data?.items.length === 0 ? (
        <StateView state="empty" message={t('admin.reports.empty')} />
      ) : null}

      {reports.data?.items.map((report) => (
        <Card key={report.id} className="gap-3">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <AppText variant="cardTitle">#{report.id.slice(0, 8)}</AppText>
            <StatusBadge status={report.status} kind="report" />
          </View>
          <AppText variant="caption">
            {t('admin.report.target')}: {t(`admin.report.targetType.${report.targetType}` as TranslationKey)}
            {report.targetId ? ` · ${report.targetId.slice(0, 8)}` : ''}
          </AppText>
          <AppText variant="caption">
            {t('admin.report.reason')}: {t(`admin.report.reason.${report.reason}` as TranslationKey)}
          </AppText>
          <AppText variant="body">{report.details}</AppText>
          <AppText variant="caption">{formatDateTime(report.createdAt, locale)}</AppText>
          {report.resolutionNote ? (
            <AppText variant="caption">
              {t('admin.report.resolution')}: {report.resolutionNote}
            </AppText>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            {report.status === 'open' ? (
              <Button label={t('admin.report.review')} onPress={() => begin(report, 'in_review')} />
            ) : null}
            {report.status !== 'resolved' && report.status !== 'dismissed' ? (
              <>
                <Button label={t('admin.report.resolve')} onPress={() => begin(report, 'resolved')} />
                <Button
                  label={t('admin.report.dismiss')}
                  variant="outline"
                  onPress={() => begin(report, 'dismissed')}
                />
              </>
            ) : null}
          </View>
        </Card>
      ))}

      {selected && action ? (
        <Card className="gap-3">
          <AppText variant="sectionTitle">{t('admin.report.noteTitle')}</AppText>
          <TextField
            label={t('admin.report.noteLabel')}
            value={note}
            onChangeText={(value) => {
              setNote(value);
              setNoteError('');
            }}
            multiline
            error={noteError}
            accessibilityLabel={t('admin.report.noteLabel')}
          />
          <View className="flex-row flex-wrap gap-2">
            <View className="flex-1">
              <Button
                label={t(`admin.report.${action}` as TranslationKey)}
                variant={action === 'dismissed' ? 'danger' : 'primary'}
                loading={update.isPending}
                onPress={() =>
                  update.mutate({
                    reportId: selected.id,
                    status: action,
                    ...(action === 'in_review' ? {} : { note: note.trim() }),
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
                  setNote('');
                  setNoteError('');
                }}
              />
            </View>
          </View>
        </Card>
      ) : null}
    </AdminPage>
  );
}
