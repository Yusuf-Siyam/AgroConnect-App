import { randomUUID } from 'node:crypto';

import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import { HttpError } from '../middleware/error';
import { writeAdminAudit } from './adminAudit';
import type { Role } from '../types/auth';
import type { Report, ReportStatus } from '../types/admin';
import type {
  AdminReportQuery,
  CreateReportInput,
  ReportStatusInput,
} from '../validators/admin';

const storedReportSchema = z.object({
  id: z.string().min(1),
  reporterId: z.string().min(1),
  reporterRole: z.enum(['farmer', 'buyer', 'transporter', 'admin']),
  targetType: z.enum(['product', 'order', 'user', 'delivery', 'other']),
  targetId: z.string().optional(),
  reason: z.enum(['fraud', 'quality', 'safety', 'delivery', 'other']),
  details: z.string(),
  status: z.enum(['open', 'in_review', 'resolved', 'dismissed']),
  resolutionNote: z.string().optional(),
  moderatorId: z.string().optional(),
  createdAt: z.unknown(),
  updatedAt: z.unknown(),
});

type TimestampLike = { toDate?: () => Date };

function toIsoString(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object') {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  }
  return new Date(0).toISOString();
}

function serializeReport(data: unknown): Report {
  const report = storedReportSchema.parse(data);
  return {
    id: report.id,
    reporterId: report.reporterId,
    reporterRole: report.reporterRole,
    targetType: report.targetType,
    targetId: report.targetId,
    reason: report.reason,
    details: report.details,
    status: report.status,
    resolutionNote: report.resolutionNote,
    moderatorId: report.moderatorId,
    createdAt: toIsoString(report.createdAt),
    updatedAt: toIsoString(report.updatedAt),
  };
}

export function parseStoredReport(data: unknown): Report {
  return serializeReport(data);
}

function reportsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('reports');
}

export async function createReport(
  reporterId: string,
  reporterRole: Role,
  input: CreateReportInput,
): Promise<Report> {
  const reference = reportsCollection().doc(randomUUID());
  const now = FieldValue.serverTimestamp();
  const report = {
    id: reference.id,
    reporterId,
    reporterRole,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    reason: input.reason,
    details: input.details,
    status: 'open' as ReportStatus,
    createdAt: now,
    updatedAt: now,
  };
  await reference.set(report);
  return serializeReport({ ...report, targetId: input.targetId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
}

export async function listReports(query: AdminReportQuery): Promise<{
  items: Report[];
  total: number;
  limit: number;
  offset: number;
}> {
  // One unfiltered collection read; all filters and ordering are bounded in memory.
  const snapshot = await reportsCollection().get();
  const reports = snapshot.docs
    .map((document) => serializeReport(document.data()))
    .filter((report) => (query.status ? report.status === query.status : true))
    .filter((report) => (query.targetType ? report.targetType === query.targetType : true))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return {
    items: reports.slice(query.offset, query.offset + query.limit),
    total: reports.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function updateReportStatus(
  reportId: string,
  moderatorId: string,
  input: ReportStatusInput,
): Promise<Report> {
  const { firestore } = getFirebaseAdmin();
  const reference = reportsCollection().doc(reportId);

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) {
      throw new HttpError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    }
    const current = storedReportSchema.parse(snapshot.data());
    if (current.status === 'resolved' || current.status === 'dismissed') {
      throw new HttpError(400, 'REPORT_ALREADY_CLOSED', 'Closed reports cannot be changed.');
    }

    transaction.update(reference, {
      status: input.status,
      resolutionNote: input.resolutionNote ?? null,
      moderatorId,
      updatedAt: FieldValue.serverTimestamp(),
    });
    writeAdminAudit(transaction, {
      action: `report.${input.status}`,
      targetType: 'report',
      targetId: reportId,
      actorId: moderatorId,
      details: input.resolutionNote,
    });
  });

  return (await getReport(reportId))!;
}

export async function getReport(reportId: string): Promise<Report | null> {
  const snapshot = await reportsCollection().doc(reportId).get();
  return snapshot.exists ? serializeReport(snapshot.data()) : null;
}

export async function countOpenReports(): Promise<number> {
  const snapshot = await reportsCollection().get();
  return snapshot.docs.reduce((count, document) => {
    const status = document.get('status');
    return count + (status === 'open' || status === 'in_review' ? 1 : 0);
  }, 0);
}

export async function reportStatusCounts(): Promise<Record<ReportStatus, number>> {
  const counts: Record<ReportStatus, number> = {
    open: 0,
    in_review: 0,
    resolved: 0,
    dismissed: 0,
  };
  const snapshot = await reportsCollection().get();
  for (const document of snapshot.docs) {
    const status = document.get('status') as ReportStatus | undefined;
    if (status && status in counts) counts[status] += 1;
  }
  return counts;
}

export async function ensureReportExists(reportId: string): Promise<void> {
  if (!(await getReport(reportId))) {
    throw new HttpError(404, 'REPORT_NOT_FOUND', 'Report not found.');
  }
}
