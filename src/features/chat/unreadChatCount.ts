import type { Role } from '../../types/user';

import type { Chat } from './types';
import { unreadFor } from './validation';

/** Header badge total across every conversation the signed-in user can see. */
export function totalUnreadChatCount(chats: Chat[], uid: string, role?: Role): number {
  if (!uid) return 0;
  return chats.reduce((total, chat) => total + unreadFor(chat, uid, role === 'admin'), 0);
}
