import type { NotificationParams, NotificationRecord, NotificationTarget, NotificationType } from './types';

type NotificationData = Record<string, unknown>;

/** Same allow-list the backend uses before returning a notification over REST. */
export function toIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function parseParams(raw: NotificationData): NotificationParams {
  if (typeof raw.chatId === 'string' && typeof raw.senderName === 'string') {
    return { chatId: raw.chatId, senderName: raw.senderName };
  }
  if (typeof raw.listingId === 'string' && typeof raw.productId === 'string') {
    return { listingId: raw.listingId, productId: raw.productId };
  }
  if (typeof raw.groupId === 'string' && typeof raw.productId === 'string') {
    return { groupId: raw.groupId, productId: raw.productId };
  }
  return { orderId: String(raw.orderId ?? '') };
}

function parseTarget(raw: NotificationData): NotificationTarget {
  const url = String(raw.url ?? '');
  if (typeof raw.chatId === 'string') return { chatId: raw.chatId, url };
  if (typeof raw.productId === 'string') return { productId: raw.productId, url };
  return { orderId: String(raw.orderId ?? ''), url };
}

/** Realtime snapshots use the same shape as the backend REST serializer. */
export function parseNotificationRecord(id: string, data: NotificationData): NotificationRecord {
  const rawParams = (data.params ?? {}) as NotificationData;
  const rawTarget = (data.target ?? {}) as NotificationData;

  return {
    id,
    userId: String(data.userId ?? ''),
    type: data.type as NotificationType,
    params: parseParams(rawParams),
    target: parseTarget(rawTarget),
    readAt: data.readAt ? toIsoString(data.readAt) : null,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}
