import { FieldValue, type Transaction } from 'firebase-admin/firestore';
import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import type { AdminAuditLog, ListResponse } from '../types/admin';
import type { AdminAuditQuery } from '../validators/admin';

const storedAuditSchema = z.object({
  id: z.string().min(1),
  action: z.string().min(1).max(120),
  targetType: z.string().min(1).max(80),
  targetId: z.string().min(1).max(128),
  actorId: z.string().min(1).max(128),
  details: z.string().nullable().optional(),
  createdAt: z.unknown(),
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

function serializeAudit(data: unknown): AdminAuditLog {
  const log = storedAuditSchema.parse(data);
  return {
    id: log.id,
    action: log.action,
    targetType: log.targetType,
    targetId: log.targetId,
    actorId: log.actorId,
    ...(log.details ? { details: log.details } : {}),
    createdAt: toIsoString(log.createdAt),
  };
}

export type AdminAuditInput = {
  action: string;
  targetType: string;
  targetId: string;
  actorId: string;
  details?: string;
};

export function writeAdminAudit(transaction: Transaction, input: AdminAuditInput): void {
  const { firestore } = getFirebaseAdmin();
  const reference = firestore.collection('adminAuditLogs').doc();
  transaction.set(reference, {
    id: reference.id,
    ...input,
    details: input.details ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });
}

/** Used only by non-transactional maintenance paths. */
export async function logAdminAction(input: AdminAuditInput): Promise<void> {
  const { firestore } = getFirebaseAdmin();
  const reference = firestore.collection('adminAuditLogs').doc();
  await reference.set({
    id: reference.id,
    ...input,
    details: input.details ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });
}

/** Single unfiltered read; filtering and ordering stay bounded in memory. */
export async function listAdminAuditLogs(query: AdminAuditQuery): Promise<ListResponse<AdminAuditLog>> {
  const { firestore } = getFirebaseAdmin();
  const snapshot = await firestore.collection('adminAuditLogs').get();
  const logs = snapshot.docs
    .map((document) => serializeAudit(document.data()))
    .filter((log) => (query.action ? log.action === query.action : true))
    .filter((log) => (query.actorId ? log.actorId === query.actorId : true))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return {
    items: logs.slice(query.offset, query.offset + query.limit),
    total: logs.length,
    limit: query.limit,
    offset: query.offset,
  };
}
