import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { SpeakButton } from '@/components/common/SpeakButton';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { VoiceMicButton } from '@/components/common/VoiceMicButton';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { CROP_SUGGESTIONS } from '@/constants/agroSuggestions';
import {
  aiErrorKey,
  deleteAiConversation,
  deleteDiagnosis,
  getAiConversation,
  getDiagnosis,
  getAiPhotoStatus,
  isRetryableAiError,
  listAiConversations,
  listDiagnoses,
  sendAiMessage,
  submitDiagnosis,
} from '@/features/ai/aiService';
import { createExclusiveRunner } from '@/features/ai/diagnosisRequest';
import { ImagePermissionError, prepareDiagnosisImage, type ImageSource } from '@/features/ai/diagnosisUpload';
import { photoStatusState } from '@/features/ai/photoStatusState';
import {
  acceptPhotoSuggestionConsent,
  hasPhotoSuggestionConsent,
} from '@/features/ai/photoSuggestionConsent';
import type {
  ChatMessage,
  Conversation,
  Diagnosis,
  DiagnosisImageAsset,
  DiagnosisList,
} from '@/features/ai/types';
import { voiceOutputErrorKey } from '@/features/ai/voice/voiceOutputErrors';
import { spokenDiagnosisSummary, spokenSummary } from '@/features/ai/voice/voiceText';
import { useVoiceOutput } from '@/features/ai/voice/voiceOutput';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import { theme } from '@/theme';

type Section = 'disease' | 'assistant';
type SelectedImage = Awaited<ReturnType<typeof prepareDiagnosisImage>>;
type AiScreenError = { key: TranslationKey; retryable: boolean };
type FieldDraft = { kind: 'text'; text: string } | { kind: 'quick'; key: TranslationKey };

const DISEASE_QUICK_KEYS = [
  'ai.disease.quick1',
  'ai.disease.quick2',
  'ai.disease.quick3',
  'ai.disease.quick4',
] as const;

const ASSISTANT_CHIP_KEYS = [
  'ai.assistant.chip1',
  'ai.assistant.chip2',
  'ai.assistant.chip3',
  'ai.assistant.chip4',
] as const;

function codeOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function diagnosisIdOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'diagnosisId' in error) {
    const id = (error as { diagnosisId?: unknown }).diagnosisId;
    return typeof id === 'string' ? id : undefined;
  }
  return undefined;
}

/** Stored inline records omit base64 bytes, so compare only safe image fields. */
function sameDiagnosisImage(
  saved: DiagnosisImageAsset | undefined,
  selected: DiagnosisImageAsset | undefined,
): boolean {
  if (!saved || !selected || saved.provider !== selected.provider) return false;
  if (saved.provider === 'cloudinary' && selected.provider === 'cloudinary') {
    return saved.publicId === selected.publicId;
  }
  if (saved.provider === 'inline' && selected.provider === 'inline') {
    return saved.mimeType === selected.mimeType;
  }
  return false;
}

function isValidDate(value: string | undefined): boolean {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

export default function FarmerAiScreen() {
  const { t } = useTranslation();
  const [section, setSection] = useState<Section>('disease');
  const [autoRead, setAutoRead] = useState(false);
  const [followUp, setFollowUp] = useState<string | null>(null);

  return (
    <FarmerPage title={t('ai.title')} subtitle={t('ai.subtitle')}>
      <View className="flex-row gap-2">
        <Button
          label={t('ai.section.disease')}
          variant={section === 'disease' ? 'primary' : 'outline'}
          onPress={() => {
            setFollowUp(null);
            setSection('disease');
          }}
        />
        <Button
          label={t('ai.section.assistant')}
          variant={section === 'assistant' ? 'primary' : 'outline'}
          onPress={() => {
            setFollowUp(null);
            setSection('assistant');
          }}
        />
      </View>

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: autoRead }}
        accessibilityLabel={t('ai.voice.readAloud')}
        accessibilityHint={t('ai.voice.readAloudHint')}
        onPress={() => setAutoRead((current) => !current)}
        className="min-h-12 flex-row items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3"
      >
        <View
          className={`h-6 w-6 items-center justify-center rounded-md border ${
            autoRead ? 'border-primary bg-primary' : 'border-line bg-surface'
          }`}
        >
          {autoRead ? <Ionicons name="checkmark" size={16} color={theme.colors.surface} /> : null}
        </View>
        <View className="flex-1">
          <AppText>{t('ai.voice.readAloud')}</AppText>
          <AppText variant="caption">{t('ai.voice.readAloudHint')}</AppText>
        </View>
      </Pressable>

      {section === 'disease' ? (
        <DiseaseCheck
          autoRead={autoRead}
          onFollowUp={(context) => {
            setFollowUp(context);
            setSection('assistant');
          }}
        />
      ) : (
        <Assistant autoRead={autoRead} initialDraft={followUp} />
      )}
    </FarmerPage>
  );
}


function DiseaseCheck({
  autoRead,
  onFollowUp,
}: {
  autoRead: boolean;
  onFollowUp: (context: string) => void;
}) {
  const { t, locale } = useTranslation();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [cropName, setCropName] = useState('');
  const [questionInput, setQuestionInput] = useState<FieldDraft>({ kind: 'text', text: '' });
  const [busy, setBusy] = useState(false);
  const [runner] = useState(() => createExclusiveRunner<void>(setBusy));
  const [error, setError] = useState<AiScreenError | null>(null);
  const [notice, setNotice] = useState<TranslationKey | null>(null);
  const [selectedImage, setSelectedImage] = useState<SelectedImage>(null);
  const [result, setResult] = useState<Diagnosis | null>(null);
  const [consentState, setConsentState] = useState<{ uid: string; accepted: boolean } | null>(null);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const uid = profile?.uid;
  const consentLoaded = Boolean(uid && consentState?.uid === uid);
  const consented = Boolean(uid && consentState?.uid === uid && consentState.accepted);
  // A chip selection is stored as a key, so an untouched question follows the
  // active language; typed or dictated text is kept exactly as entered.
  const farmerQuestion = questionInput.kind === 'quick' ? t(questionInput.key) : questionInput.text;

  useEffect(() => {
    if (!uid) return;
    let active = true;
    void hasPhotoSuggestionConsent(uid)
      .then((saved) => {
        if (active) setConsentState({ uid, accepted: saved });
      })
      .catch(() => {
        if (active) setConsentState({ uid, accepted: false });
      });
    return () => {
      active = false;
    };
  }, [uid]);

  async function acceptConsent(): Promise<void> {
    if (!uid) return;
    setConsentSaving(true);
    setConsentError(null);
    try {
      const saved = await acceptPhotoSuggestionConsent(uid);
      if (saved) setConsentState({ uid, accepted: true });
      else setConsentError('ai.consent.storageError');
    } finally {
      setConsentSaving(false);
    }
  }

  const photoStatus = useQuery({
    queryKey: ['ai', 'photo-status'],
    queryFn: getAiPhotoStatus,
    staleTime: 60_000,
  });
  const photoState = photoStatusState({
    isPending: photoStatus.isPending,
    isError: photoStatus.isError,
    photoAdviceConfigured: photoStatus.data?.photoAdviceConfigured,
  });
  const photoEnabled = photoState === 'enabled';

  const history = useQuery({
    queryKey: ['ai', 'diagnoses'],
    queryFn: () => listDiagnoses(),
    refetchOnWindowFocus: false,
    retry: false,
  });

  const remove = useMutation({
    mutationFn: deleteDiagnosis,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'diagnoses'] });
      setResult((current) => (current && current.id === remove.variables ? null : current));
      setNotice(null);
    },
  });

  async function pickAndDiagnose(source: ImageSource | 'retry'): Promise<void> {
    setNotice(null);
    if (!uid || !consented) return;
    if (photoState === 'disabled') {
      setError({ key: 'ai.error.photoNotConfigured', retryable: false });
      return;
    }
    if (!photoEnabled) return;
    if (source === 'retry' && !selectedImage) return;

    setError(null);
    try {
      await runner.run(async () => {
        let prepared = source === 'retry' ? selectedImage : null;
        if (source !== 'retry') {
          prepared = await prepareDiagnosisImage(source);
          if (!prepared) return;
          setSelectedImage(prepared);
        }
        if (!prepared) return;

        const crop = cropName.trim();
        const question = farmerQuestion.trim();
        const diagnosis = await submitDiagnosis({
          image: prepared.image,
          // Active UI locale drives the Gemini guidance language.
          language: locale,
          ...(crop ? { cropName: crop } : {}),
          ...(question ? { farmerQuestion: question } : {}),
        });
        setResult(diagnosis);
        await queryClient.invalidateQueries({ queryKey: ['ai', 'diagnoses'] });
      });
    } catch (error) {
      if (codeOf(error) === 'DIAGNOSIS_DUPLICATE') {
        // Reopen the saved suggestion instead of leaving the farmer at a dead end.
        await queryClient.invalidateQueries({ queryKey: ['ai', 'diagnoses'] });
        const cached = queryClient.getQueryData<DiagnosisList>(['ai', 'diagnoses']);
        const duplicateId = diagnosisIdOf(error);
        let existing = duplicateId
          ? cached?.items.find((item) => item.id === duplicateId)
          : cached?.items.find((item) => sameDiagnosisImage(item.image, selectedImage?.image));
        // A duplicate older than the first history page still has an exact saved record.
        if (!existing && duplicateId) {
          existing = await getDiagnosis(duplicateId).catch(() => undefined);
        }
        if (existing) {
          setResult(existing);
          setError(null);
          setNotice('ai.disease.duplicateOpened');
          return;
        }
      }
      if (error instanceof ImagePermissionError) {
        setError({
          key:
            error.source === 'camera'
              ? error.canAskAgain
                ? 'ai.permission.cameraDenied'
                : 'ai.permission.cameraDeniedForever'
              : error.canAskAgain
                ? 'ai.permission.galleryDenied'
                : 'ai.permission.galleryDeniedForever',
          retryable: false,
        });
      } else {
        const code = codeOf(error);
        setError({
          key: code === 'AI_NOT_CONFIGURED' ? 'ai.error.photoNotConfigured' : aiErrorKey(code),
          retryable: isRetryableAiError(code),
        });
      }
    }
  }

  const updateFarmerQuestion = (text: string) => setQuestionInput({ kind: 'text', text });
  const chooseQuickQuestion = (key: TranslationKey) => setQuestionInput({ kind: 'quick', key });

  const followUpContext = (diagnosis: Diagnosis) =>
    t('ai.assistant.photoContext', {
      crop: diagnosis.cropName ?? t('ai.disease.cropPlaceholder'),
      observation:
        diagnosis.status === 'uncertain'
          ? t('ai.disease.status.uncertain')
          : diagnosis.result.label,
    });

  return (
    <View className="gap-4">
      {uid && consentLoaded && !consented ? (
        <Card className="gap-2">
          <AppText variant="subtitle">{t('ai.consent.title')}</AppText>
          <AppText variant="caption">{t('ai.consent.body')}</AppText>
          <AppText variant="caption">{t('ai.consent.privacy')}</AppText>
          {consentError ? <AppText variant="error">{t(consentError as TranslationKey)}</AppText> : null}
          <Button
            label={t('ai.consent.accept')}
            loading={consentSaving}
            onPress={() => void acceptConsent()}
          />
        </Card>
      ) : null}

      <Card className="gap-3">
        <AppText variant="subtitle">{t('ai.disease.title')}</AppText>
        <AppText variant="caption">{t('ai.disease.subtitle')}</AppText>
        <AutoSuggestField
          label={t('ai.disease.cropLabel')}
          placeholder={t('ai.disease.cropPlaceholder')}
          value={cropName}
          onChangeText={setCropName}
          items={CROP_SUGGESTIONS}
          maxLength={100}
          editable={consented}
          testID="ai-crop-input"
        />
        <View className="flex-row items-end gap-2">
          <View className="flex-1">
            <TextField
              label={t('ai.disease.questionLabel')}
              placeholder={t('ai.disease.questionPlaceholder')}
              value={farmerQuestion}
              onChangeText={updateFarmerQuestion}
              maxLength={300}
              multiline
              editable={consented}
              style={{ lineHeight: 22, minHeight: 64 }}
              testID="ai-question-input"
            />
          </View>
          <VoiceMicButton
            locale={locale}
            disabled={!consented}
            onResult={(text) => updateFarmerQuestion(text.slice(0, 300))}
            testID="ai-question-mic"
          />
        </View>
        <View className="gap-2">
          <AppText variant="label">{t('ai.disease.quickTitle')}</AppText>
          <View className="flex-row flex-wrap gap-2">
            {DISEASE_QUICK_KEYS.map((key) => (
              <Button
                key={key}
                label={t(key)}
                variant="outline"
                className="min-h-11"
                disabled={!consented}
                onPress={() => chooseQuickQuestion(key)}
              />
            ))}
          </View>
        </View>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button
              label={t('ai.disease.camera')}
              variant="outline"
              disabled={busy || !photoEnabled || !consented}
              onPress={() => void pickAndDiagnose('camera')}
            />
          </View>
          <View className="flex-1">
            <Button
              label={t('ai.disease.gallery')}
              variant="outline"
              disabled={busy || !photoEnabled || !consented}
              onPress={() => void pickAndDiagnose('gallery')}
            />
          </View>
        </View>
        {photoState === 'loading' ? (
          <AppText variant="caption">{t('ai.photoStatus.checking')}</AppText>
        ) : null}
        {photoState === 'error' ? (
          <View className="gap-2">
            <AppText variant="error">{t(aiErrorKey(codeOf(photoStatus.error)))}</AppText>
            <Button
              label={t('common.retry')}
              variant="outline"
              loading={photoStatus.isFetching}
              disabled={photoStatus.isFetching}
              onPress={() => void photoStatus.refetch()}
            />
          </View>
        ) : null}
        {photoState === 'disabled' ? (
          <AppText variant="caption" className="text-amber-700">{t('ai.error.photoNotConfigured')}</AppText>
        ) : null}
        {busy ? <AppText variant="caption">{t('ai.disease.analyzing')}</AppText> : null}
        {error ? <AppText variant="error">{t(error.key)}</AppText> : null}
        {error?.retryable && selectedImage ? (
          <Button
            label={t('ai.disease.retry')}
            variant="outline"
            disabled={busy}
            onPress={() => void pickAndDiagnose('retry')}
          />
        ) : null}
        {notice ? <AppText variant="caption">{t(notice)}</AppText> : null}
      </Card>

      {result ? (
        <DiagnosisCard
          diagnosis={result}
          autoRead={autoRead}
          onFollowUp={() => onFollowUp(followUpContext(result))}
        />
      ) : null}

      <AppText variant="subtitle">{t('ai.disease.historyTitle')}</AppText>
      {history.isPending ? <StateView state="loading" /> : null}
      {history.isError ? (
        <StateView
          state="error"
          message={t(aiErrorKey(codeOf(history.error)))}
          onRetry={() => void history.refetch()}
        />
      ) : null}
      {history.isSuccess && history.data.items.length === 0 ? (
        <StateView state="empty" message={t('ai.disease.historyEmpty')} />
      ) : null}
      {history.data?.items.map((item) => (
        <Card key={item.id} className="gap-2">
          <AppText variant="label">{item.cropName ?? t('ai.disease.cropPlaceholder')}</AppText>
          {isValidDate(item.createdAt) ? (
            <AppText variant="caption">{new Date(item.createdAt).toLocaleString()}</AppText>
          ) : null}
          <AppText>{item.status === 'uncertain' ? t('ai.disease.status.uncertain') : item.result.label}</AppText>
          <View className="flex-row flex-wrap gap-2">
            <Button label={t('ai.disease.view')} variant="outline" onPress={() => setResult(item)} />
            <SpeakButton
              text={spokenDiagnosisSummary(
                [
                  item.status === 'uncertain' ? t('ai.disease.status.uncertain') : item.result.label,
                  item.guidance,
                ],
                locale,
                t('ai.disease.notice'),
              )}
            />
            <Button
              label={t('ai.disease.followUp')}
              variant="outline"
              onPress={() => onFollowUp(followUpContext(item))}
            />
            <Button
              label={t('ai.disease.delete')}
              variant="danger"
              loading={remove.isPending && remove.variables === item.id}
              onPress={() => remove.mutate(item.id)}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

function DiagnosisCard({
  diagnosis,
  autoRead,
  onFollowUp,
}: {
  diagnosis: Diagnosis;
  autoRead: boolean;
  onFollowUp: () => void;
}) {
  const { t, locale } = useTranslation();
  const { speak, error: voiceError } = useVoiceOutput();
  const spokenRef = useRef<string | null>(null);
  const alternatives = Array.isArray(diagnosis.result.alternatives)
    ? diagnosis.result.alternatives
    : [];
  const statusKey =
    diagnosis.status === 'uncertain'
      ? 'ai.disease.status.uncertain'
      : diagnosis.status === 'possible'
        ? 'ai.disease.status.possible'
        : 'ai.disease.status.likely';
  const spokenText = spokenDiagnosisSummary(
    [
      t('ai.disease.resultTitle'),
      t(statusKey),
      diagnosis.status !== 'uncertain' ? diagnosis.result.label : null,
      alternatives.length > 0
        ? `${t('ai.disease.alternatives')}: ${alternatives.join(', ')}`
        : null,
      diagnosis.guidance,
    ],
    locale,
    t('ai.disease.notice'),
  );

  useEffect(() => {
    if (!autoRead || spokenRef.current === diagnosis.id) return;
    spokenRef.current = diagnosis.id;
    speak(spokenText, locale);
  }, [autoRead, diagnosis.id, locale, speak, spokenText]);

  return (
    <Card className="gap-2">
      <AppText variant="subtitle">{t('ai.disease.resultTitle')}</AppText>
      <AppText variant="label">{t(statusKey)}</AppText>
      {diagnosis.status !== 'uncertain' ? <AppText>{diagnosis.result.label}</AppText> : null}
      {alternatives.length > 0 ? (
        <AppText variant="caption">
          {t('ai.disease.alternatives')}: {alternatives.join(', ')}
        </AppText>
      ) : null}
      {diagnosis.guidance ? <AppText>{diagnosis.guidance}</AppText> : null}
      {diagnosis.status === 'uncertain' ? (
        <View className="gap-1">
          <AppText variant="label">{t('ai.disease.tipsTitle')}</AppText>
          <AppText variant="caption">{t('ai.disease.tips')}</AppText>
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <SpeakButton text={spokenText} />
        <Button label={t('ai.disease.followUp')} variant="outline" onPress={onFollowUp} />
      </View>
      {voiceError ? (
        <AppText variant="caption" className="text-amber-700">
          {t(voiceOutputErrorKey(voiceError))}
        </AppText>
      ) : null}
      <AppText variant="caption">{t('ai.disease.notice')}</AppText>
    </Card>
  );
}

function Assistant({
  autoRead,
  initialDraft,
}: {
  autoRead: boolean;
  initialDraft: string | null;
}) {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const { speak } = useVoiceOutput();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftInput, setDraftInput] = useState<FieldDraft>(() => ({
    kind: 'text',
    text: initialDraft ?? '',
  }));
  const [sending, setSending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [failedDraft, setFailedDraft] = useState<string | null>(null);
  // Chips keep their key, so the draft follows a locale switch until edited.
  const draft = draftInput.kind === 'quick' ? t(draftInput.key) : draftInput.text;

  const updateDraft = (text: string) => setDraftInput({ kind: 'text', text });
  const chooseQuickChip = (key: TranslationKey) => setDraftInput({ kind: 'quick', key });

  const conversations = useQuery({
    queryKey: ['ai', 'conversations'],
    queryFn: () => listAiConversations(),
    // Focus refetch spam made a failing history read repeat on every tab switch.
    refetchOnWindowFocus: false,
    // No automatic retries for 4xx/repeated 5xx; the error view keeps manual Retry.
    retry: false,
  });

  const remove = useMutation({
    mutationFn: deleteAiConversation,
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
    },
  });

  async function openConversation(conversation: Conversation): Promise<void> {
    setErrorKey(null);
    try {
      const full = await getAiConversation(conversation.id);
      setConversationId(full.id);
      setMessages(full.messages);
    } catch (error) {
      setErrorKey(aiErrorKey(codeOf(error)));
    }
  }

  async function send(text: string): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 1000) return;
    setSending(true);
    setErrorKey(null);
    setFailedDraft(null);
    try {
      const response = await sendAiMessage({
        message: trimmed,
        // Active UI locale drives the Gemini reply language.
        language: locale,
        ...(conversationId ? { conversationId } : {}),
      });
      setConversationId(response.conversation.id);
      setMessages(response.conversation.messages);
      setDraftInput({ kind: 'text', text: '' });
      if (autoRead) {
        const lastReply = [...response.conversation.messages]
          .reverse()
          .find((message) => message.role === 'assistant');
        if (lastReply) speak(spokenSummary(lastReply.text, locale), locale);
      }
      void queryClient.invalidateQueries({ queryKey: ['ai', 'conversations'] });
    } catch (error) {
      setErrorKey(aiErrorKey(codeOf(error)));
      setFailedDraft(trimmed);
    } finally {
      setSending(false);
    }
  }

  return (
    <View className="gap-4">
      <Card className="gap-2">
        <AppText variant="subtitle">{t('ai.assistant.title')}</AppText>
        <AppText variant="caption">{t('ai.assistant.subtitle')}</AppText>
        <ScrollView className="max-h-72" contentContainerStyle={{ gap: 8 }}>
          {messages.length === 0 ? (
            <AppText variant="caption">{t('ai.assistant.empty')}</AppText>
          ) : (
            messages.map((message, index) => (
              <View
                key={`${message.createdAt}-${index}`}
                className={`rounded-xl p-3 ${message.role === 'user' ? 'self-end bg-primary' : 'self-start bg-canvas'}`}
              >
                <AppText className={message.role === 'user' ? 'text-white' : ''}>{message.text}</AppText>
                <AppText variant="caption" className={message.role === 'user' ? 'text-white' : ''}>
                  {new Date(message.createdAt).toLocaleTimeString()}
                </AppText>
                {message.role === 'assistant' ? (
                  <View className="mt-2">
                    <SpeakButton text={spokenSummary(message.text, locale)} variant="ghost" />
                  </View>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
        {errorKey ? <AppText variant="error">{t(errorKey as TranslationKey)}</AppText> : null}
        {failedDraft ? (
          <Button label={t('ai.assistant.retry')} variant="outline" onPress={() => void send(failedDraft)} />
        ) : null}
        {messages.length === 0 ? (
          <View className="gap-2">
            <AppText variant="label">{t('ai.assistant.quickTitle')}</AppText>
            <View className="flex-row flex-wrap gap-2">
              {ASSISTANT_CHIP_KEYS.map((key) => (
                <Button
                  key={key}
                  label={t(key)}
                  variant="outline"
                  className="min-h-11"
                  onPress={() => chooseQuickChip(key)}
                />
              ))}
            </View>
          </View>
        ) : null}
        <View className="flex-row items-end gap-2">
          <View className="flex-1">
            <TextField
              label={t('ai.assistant.messageLabel')}
              placeholder={t('ai.assistant.placeholder')}
              value={draft}
              onChangeText={updateDraft}
              multiline
              maxLength={1000}
              style={{ lineHeight: 24, minHeight: 72 }}
              testID="ai-assistant-input"
            />
          </View>
          <VoiceMicButton
            locale={locale}
            onResult={(text) => updateDraft(text.slice(0, 1000))}
            testID="ai-assistant-mic"
          />
        </View>
        <Button
          label={sending ? t('ai.assistant.sending') : t('ai.assistant.send')}
          loading={sending}
          disabled={draft.trim().length === 0 || sending}
          onPress={() => void send(draft)}
        />
      </Card>

      <AppText variant="subtitle">{t('ai.assistant.historyTitle')}</AppText>
      {conversations.isPending ? <StateView state="loading" /> : null}
      {conversations.isError ? (
        <StateView
          state="error"
          message={t(aiErrorKey(codeOf(conversations.error)))}
          onRetry={() => void conversations.refetch()}
        />
      ) : null}
      {conversations.data?.items.length === 0 ? (
        <StateView state="empty" message={t('ai.assistant.historyEmpty')} />
      ) : null}
      {conversations.data?.items.map((item) => (
        <Card key={item.id} className="gap-2">
          <AppText variant="label">{item.title ?? t('ai.assistant.newChat')}</AppText>
          <AppText variant="caption">{new Date(item.updatedAt).toLocaleString()}</AppText>
          <View className="flex-row gap-2">
            <Button label={t('ai.assistant.open')} variant="outline" onPress={() => void openConversation(item)} />
            <Button
              label={t('ai.assistant.delete')}
              variant="danger"
              loading={remove.isPending && remove.variables === item.id}
              onPress={() => remove.mutate(item.id)}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}
