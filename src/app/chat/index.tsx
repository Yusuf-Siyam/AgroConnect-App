import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';

import { NotificationList } from '@/components/chat/NotificationList';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { NavigationBackButton } from '@/components/navigation/NavigationBackButton';
import { chatErrorKey, createChat } from '@/features/chat/chatService';
import { otherParticipant } from '@/features/chat/chatIds';
import { useChats } from '@/features/chat/useChat';
import { unreadFor } from '@/features/chat/validation';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';

export default function ChatListScreen() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const router = useRouter();
  const uid = profile?.uid ?? '';
  const role = profile?.role ?? 'farmer';
  const chats = useChats(uid, role);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  async function openSupport(): Promise<void> {
    if (!uid || busy) return;
    setBusy(true);
    setErrorKey(null);
    try {
      const chat = await createChat({ type: 'support' });
      router.push(`/chat/${chat.id}` as Href);
    } catch (error) {
      setErrorKey(chatErrorKey((error as { code?: string }).code));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll>
      <View className="mx-auto w-full max-w-4xl gap-6 px-4 py-6 sm:px-6">
        <NavigationBackButton />
        <View className="gap-1.5">
          <AppText variant="pageTitle">{t('chat.title')}</AppText>
          <AppText variant="subtitle">{t('chat.subtitle')}</AppText>
        </View>

        {role !== 'admin' ? (
          <Button
            label={busy ? t('common.loading') : t('chat.supportAction')}
            variant="outline"
            disabled={busy}
            loading={busy}
            onPress={() => void openSupport()}
          />
        ) : null}
        {errorKey ? <AppText variant="error">{t(errorKey)}</AppText> : null}

        <NotificationList uid={uid} />

        <View className="gap-3">
          <AppText variant="sectionTitle">{t('chat.conversationsTitle')}</AppText>
          {chats.loading ? <StateView state="loading" /> : null}
          {chats.error ? (
            <StateView
              state="error"
              message={t('chat.error.loadFailed')}
              onRetry={chats.retry}
            />
          ) : null}
          {!chats.loading && !chats.error && chats.items.length === 0 ? (
            <StateView state="empty" message={t('chat.empty')} />
          ) : null}

          {chats.items.map((chat) => {
            const other = otherParticipant(chat, uid);
            const title =
              chat.type === 'support'
                ? t('chat.supportThread')
                : (other?.displayName ?? t('chat.unknownParticipant'));
            const unread = unreadFor(chat, uid, role === 'admin');

            return (
              <TouchableOpacity
                key={chat.id}
                accessibilityRole="link"
                onPress={() => router.push(`/chat/${chat.id}` as Href)}
              >
                <Card className="flex-row items-center gap-4 p-4">
                  <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: 'var(--thread-tint, #E3F1E9)' }}>
                    <AppText className="font-semibold" style={{ color: 'var(--thread-dark, #0E5337)' }}>
                      {title.trim().slice(0, 1).toUpperCase()}
                    </AppText>
                  </View>
                  <View className="flex-1 gap-1">
                    <AppText className="font-semibold text-ink">{title}</AppText>
                    <AppText variant="caption">
                      {chat.lastMessageAt
                        ? new Date(chat.lastMessageAt).toLocaleString()
                        : t('chat.noMessages')}
                    </AppText>
                  </View>
                  {unread > 0 ? (
                    <View className="min-w-6 items-center rounded-full px-2 py-1" style={{ backgroundColor: 'var(--thread, #6B2D78)' }}>
                      <AppText className="text-xs font-semibold text-white">{unread}</AppText>
                    </View>
                  ) : null}
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
