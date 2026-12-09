import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';

import { getFirebase } from '@/services/firebase';

import { parseNotificationRecord, toIsoString as toIso } from './notificationParser';
import { sortChatsByRecent, sortNotificationsByRecent } from './recentOrder';
import type { Role } from '../../types/user';
import type { Chat, ChatMessage, NotificationRecord, ParticipantInfo } from './types';

type LiveState<T> = { items: T[]; loading: boolean; error: boolean; retry: () => void };
type SnapshotLike = { id: string; data: () => DocumentData | undefined };

const noRetry = () => {};
const EMPTY_CHATS: LiveState<Chat> = { items: [], loading: false, error: false, retry: noRetry };
const EMPTY_MESSAGES: LiveState<ChatMessage> = { items: [], loading: false, error: false, retry: noRetry };
const EMPTY_NOTIFICATIONS: LiveState<NotificationRecord> = {
  items: [],
  loading: false,
  error: false,
  retry: noRetry,
};
const EMPTY_CHAT = { chat: null, loading: false, error: false };

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

function parseChat(snapshot: SnapshotLike): Chat {
  const data = snapshot.data() ?? {};
  const participantInfo: Record<string, ParticipantInfo> = {};
  for (const [key, value] of Object.entries(data.participantInfo ?? {})) {
    const info = value as Partial<ParticipantInfo> | undefined;
    if (!info || typeof info.displayName !== 'string' || typeof info.role !== 'string') continue;
    participantInfo[key] = { displayName: info.displayName, role: info.role };
  }
  const unreadCounts: Record<string, number> = {};
  for (const [key, value] of Object.entries(data.unreadCounts ?? {})) {
    unreadCounts[key] = Number(value) || 0;
  }

  return {
    id: snapshot.id,
    type: data.type,
    participants: toStringArray(data.participants),
    participantInfo,
    ...(data.buyerId ? { buyerId: String(data.buyerId) } : {}),
    ...(data.farmerId ? { farmerId: String(data.farmerId) } : {}),
    ...(data.transporterId ? { transporterId: String(data.transporterId) } : {}),
    ...(data.orderId ? { orderId: String(data.orderId) } : {}),
    lastMessageAt: data.lastMessageAt ? toIso(data.lastMessageAt) : null,
    unreadCounts,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function parseMessage(snapshot: SnapshotLike): ChatMessage {
  const data = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    chatId: String(data.chatId),
    senderId: String(data.senderId),
    text: String(data.text),
    createdAt: toIso(data.createdAt),
    readBy: toStringArray(data.readBy),
  };
}

function parseNotification(snapshot: SnapshotLike): NotificationRecord {
  return parseNotificationRecord(snapshot.id, (snapshot.data() ?? {}) as Record<string, unknown>);
}

/** Deferred so a missing Firebase config becomes an error state, not a render throw. */
function deferSetup(
  active: () => boolean,
  setup: (firestore: Firestore) => () => void,
  onError: () => void,
): () => void {
  let unsubscribe: (() => void) | undefined;
  void Promise.resolve()
    .then(() => {
      const { firestore } = getFirebase();
      if (!active()) return;
      unsubscribe = setup(firestore);
    })
    .catch(onError);
  return () => {
    unsubscribe?.();
  };
}

/** Realtime READ listeners only; every write goes through the REST backend. */
export function useChats(uid: string, role: Role): LiveState<Chat> {
  const [state, setState] = useState<LiveState<Chat>>({ items: [], loading: true, error: false, retry: noRetry });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    const cleanup = deferSetup(
      () => active,
      (firestore) => {
        setState({ items: [], loading: true, error: false, retry });
        // One single-field query; recency is sorted in memory so a pending
        // participants+updatedAt composite index cannot hide the chat list.
        const base = collection(firestore, 'chats');
        const chatQuery =
          role === 'admin'
            ? query(base, where('type', '==', 'support'))
            : query(base, where('participants', 'array-contains', uid));
        return onSnapshot(
          chatQuery,
          (snapshot) => {
            if (!active) return;
            const chats = snapshot.docs.map(parseChat).filter((chat) =>
              role === 'admin' ? chat.type === 'support' : chat.participants.includes(uid),
            );
            setState({ items: sortChatsByRecent(chats), loading: false, error: false, retry });
          },
          () => {
            if (active) setState({ items: [], loading: false, error: true, retry });
          },
        );
      },
      () => {
        if (active) setState({ items: [], loading: false, error: true, retry });
      },
    );
    return () => {
      active = false;
      cleanup();
    };
  }, [uid, role, attempt, retry]);

  return uid ? state : EMPTY_CHATS;
}

export function useChat(
  chatId: string,
): { chat: Chat | null; loading: boolean; error: boolean; retry: () => void } {
  const [state, setState] = useState<{ chat: Chat | null; loading: boolean; error: boolean }>({
    chat: null,
    loading: true,
    error: false,
  });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!chatId) return;
    let active = true;
    const cleanup = deferSetup(
      () => active,
      (firestore) => {
        setState({ chat: null, loading: true, error: false });
        return onSnapshot(
          doc(firestore, 'chats', chatId),
          (snapshot) => {
            if (active) {
              setState({
                chat: snapshot.exists() ? parseChat(snapshot) : null,
                loading: false,
                error: false,
              });
            }
          },
          () => {
            if (active) setState({ chat: null, loading: false, error: true });
          },
        );
      },
      () => {
        if (active) setState({ chat: null, loading: false, error: true });
      },
    );
    return () => {
      active = false;
      cleanup();
    };
  }, [chatId, attempt, retry]);

  return chatId ? { ...state, retry } : { ...EMPTY_CHAT, retry: noRetry };
}

export function useMessages(chatId: string): LiveState<ChatMessage> {
  const [state, setState] = useState<LiveState<ChatMessage>>({
    items: [],
    loading: true,
    error: false,
    retry: noRetry,
  });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!chatId) return;
    let active = true;
    const cleanup = deferSetup(
      () => active,
      (firestore) => {
        setState({ items: [], loading: true, error: false, retry });
        return onSnapshot(
          // Single-field automatic index; no composite index is needed.
          query(collection(firestore, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc')),
          (snapshot) => {
            if (active) setState({ items: snapshot.docs.map(parseMessage), loading: false, error: false, retry });
          },
          () => {
            if (active) setState({ items: [], loading: false, error: true, retry });
          },
        );
      },
      () => {
        if (active) setState({ items: [], loading: false, error: true, retry });
      },
    );
    return () => {
      active = false;
      cleanup();
    };
  }, [chatId, attempt, retry]);

  return chatId ? state : EMPTY_MESSAGES;
}

export function useNotifications(uid: string): LiveState<NotificationRecord> {
  const [state, setState] = useState<LiveState<NotificationRecord>>({
    items: [],
    loading: true,
    error: false,
    retry: noRetry,
  });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    const cleanup = deferSetup(
      () => active,
      (firestore) => {
        setState({ items: [], loading: true, error: false, retry });
        return onSnapshot(
          // Single equality query; unread preview ordering is applied locally.
          query(collection(firestore, 'notifications'), where('userId', '==', uid)),
          (snapshot) => {
            if (!active) return;
            const notifications = snapshot.docs
              .map(parseNotification)
              .filter((notification) => notification.userId === uid);
            setState({
              items: sortNotificationsByRecent(notifications),
              loading: false,
              error: false,
              retry,
            });
          },
          () => {
            if (active) setState({ items: [], loading: false, error: true, retry });
          },
        );
      },
      () => {
        if (active) setState({ items: [], loading: false, error: true, retry });
      },
    );
    return () => {
      active = false;
      cleanup();
    };
  }, [uid, attempt, retry]);

  return uid ? state : EMPTY_NOTIFICATIONS;
}
