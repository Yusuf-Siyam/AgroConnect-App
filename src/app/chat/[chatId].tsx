import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Screen } from '@/components/common/Screen';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { NavigationBackButton } from '@/components/navigation/NavigationBackButton';
import { chatErrorKey, markChatRead, sendChatMessage } from '@/features/chat/chatService';
import { otherParticipant } from '@/features/chat/chatIds';
import { useChat, useMessages } from '@/features/chat/useChat';
import { CHAT_MESSAGE_MAX_LENGTH, normalizeChatMessage } from '@/features/chat/validation';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';

export default function ChatThreadScreen() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { t } = useTranslation();
  const { profile } = useAuth();
  const uid = profile?.uid ?? '';
  const { chat, loading: chatLoading, error: chatError, retry: retryChat } = useChat(chatId);
  const messages = useMessages(chatId);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const lastMarkedCount = useRef<number | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Opening a thread and each new message mark it read via the backend.
  useEffect(() => {
    const count = messages.items.length;
    if (!chatId || count === 0 || lastMarkedCount.current === count) return;
    lastMarkedCount.current = count;
    void markChatRead(chatId).catch(() => {
      lastMarkedCount.current = null;
    });
  }, [chatId, messages.items.length]);

  // Keep the newest reply visible when a thread opens or a message arrives.
  useEffect(() => {
    if (messages.items.length > 0) scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages.items.length]);

  async function send(): Promise<void> {
    const text = normalizeChatMessage(draft);
    if (!text || sending) return;
    setSending(true);
    setErrorKey(null);
    try {
      await sendChatMessage(chatId, text);
      setDraft('');
    } catch (error) {
      setErrorKey(chatErrorKey((error as { code?: string }).code));
    } finally {
      setSending(false);
    }
  }

  const counterparty = chat ? otherParticipant(chat, uid) : undefined;
  const title =
    chat?.type === 'support'
      ? t('chat.supportThread')
      : (counterparty?.displayName ?? t('chat.title'));
  const roleLabel = counterparty
    ? counterparty.role === 'support'
      ? t('chat.supportThread')
      : t(`roles.${counterparty.role}` as TranslationKey)
    : null;
  const participantLabel =
    counterparty && roleLabel
      ? t('chat.counterparty', { name: counterparty.displayName, role: roleLabel })
      : title;

  return (
    <Screen>
      <View className="flex-1">
        <View className="border-b border-line bg-surface/95">
          <View className="mx-auto w-full max-w-4xl flex-row items-center gap-3 px-4 py-3 sm:px-6">
            <NavigationBackButton compact />
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: 'var(--thread-tint, #E3F1E9)' }}>
              <AppText className="font-semibold" style={{ color: 'var(--thread-dark, #0E5337)' }}>{title.trim().slice(0, 1).toUpperCase()}</AppText>
            </View>
            <View className="flex-1">
              <AppText variant="cardTitle">{title}</AppText>
              <AppText variant="caption">{participantLabel}</AppText>
            </View>
          </View>
        </View>

        {chatLoading || messages.loading ? <StateView state="loading" /> : null}
        {chatError || messages.error ? (
          <StateView
            state="error"
            message={t('chat.error.loadFailed')}
            onRetry={() => {
              if (chatError) retryChat();
              if (messages.error) messages.retry();
            }}
          />
        ) : null}
        {!chatLoading && !chatError && !chat ? (
          <StateView state="empty" message={t('chat.error.notFound')} />
        ) : null}

        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16, gap: 12 }}
        >
          <View className="mx-auto w-full max-w-4xl gap-3">
          {messages.items.map((message) => {
            const mine =
              message.senderId === uid ||
              (profile?.role === 'admin' && message.senderId === 'support');
            return (
              <View
                key={message.id}
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  mine
                    ? 'self-end rounded-br-md'
                    : 'self-start rounded-bl-md border border-line bg-surface'
                }`}
                style={mine ? { backgroundColor: 'var(--thread, #6B2D78)' } : undefined}
              >
                <AppText className={mine ? 'text-white' : 'text-ink'}>{message.text}</AppText>
                <AppText variant="caption" className={mine ? 'mt-1 text-white/80' : 'mt-1 text-muted'}>
                  {new Date(message.createdAt).toLocaleTimeString()}
                </AppText>
              </View>
            );
          })}
          </View>
        </ScrollView>

        <View className="border-t border-line bg-surface px-4 py-3 sm:px-6">
          <View className="mx-auto w-full max-w-4xl gap-2">
            {errorKey ? <AppText variant="error">{t(errorKey)}</AppText> : null}
            <View className="flex-row items-end gap-2">
              <View className="flex-1">
                <TextField
                  label={t('chat.messageLabel')}
                  placeholder={t('chat.placeholder')}
                  value={draft}
                  onChangeText={setDraft}
                  multiline
                  maxLength={CHAT_MESSAGE_MAX_LENGTH}
                  style={{ maxHeight: 120 }}
                />
              </View>
              <Button
                label={t('chat.send')}
                loading={sending}
                disabled={sending || normalizeChatMessage(draft) === null}
                onPress={() => void send()}
              />
            </View>
          </View>
        </View>
      </View>
    </Screen>
  );
}
