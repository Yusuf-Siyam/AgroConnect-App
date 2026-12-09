import type { Chat, NotificationRecord } from './types';

export function timestampMs(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Firestore listeners use one single-field query, so recency is applied here.
 * The id tie-breaker keeps both realtime and REST lists stable.
 */
export function sortChatsByRecent(chats: Chat[]): Chat[] {
  return [...chats].sort((left, right) => {
    const byTime = timestampMs(right.updatedAt) - timestampMs(left.updatedAt);
    return byTime || right.id.localeCompare(left.id);
  });
}

export function sortNotificationsByRecent(notifications: NotificationRecord[]): NotificationRecord[] {
  return [...notifications].sort((left, right) => {
    const byTime = timestampMs(right.createdAt) - timestampMs(left.createdAt);
    return byTime || right.id.localeCompare(left.id);
  });
}
