import { api, assertApiConfigured, toApiError } from '@/services/api';

import type {
  ChatResult,
  Conversation,
  ConversationList,
  Diagnosis,
  DiagnosisList,
} from './types';

async function request<T>(operation: () => Promise<{ data: T }>): Promise<T> {
  assertApiConfigured();
  try {
    return (await operation()).data;
  } catch (error) {
    throw toApiError(error);
  }
}

export function sendAiMessage(input: {
  message: string;
  language: 'bn' | 'en';
  conversationId?: string;
}): Promise<ChatResult> {
  // The backend may retry a transient Gemini failure, so allow longer than the
  // global API timeout for this one request.
  return request(() => api.post<ChatResult>('/api/ai/chat', input, { timeout: 60_000 }));
}

export function listAiConversations(limit = 20, offset = 0): Promise<ConversationList> {
  return request(() => api.get<ConversationList>('/api/ai/conversations', { params: { limit, offset } }));
}

export function getAiConversation(conversationId: string): Promise<Conversation> {
  return request(() => api.get<Conversation>(`/api/ai/conversations/${conversationId}`));
}

export function deleteAiConversation(conversationId: string): Promise<void> {
  return request(() => api.delete<void>(`/api/ai/conversations/${conversationId}`));
}

export type AiPhotoStatus = {
  provider: 'none' | 'gemini' | 'external' | 'invalid';
  photoAdviceConfigured: boolean;
  geminiApiKeyPresent: boolean;
  geminiVisionModelPresent: boolean;
  externalConfigured: boolean;
};

/** Secret-free flags from the running server, not from the client bundle. */
export function getAiPhotoStatus(): Promise<AiPhotoStatus> {
  return request(() => api.get<AiPhotoStatus>('/api/ai/status'));
}

export function submitDiagnosis(input: {
  image: Diagnosis['image'];
  language: 'bn' | 'en';
  cropName?: string;
  farmerQuestion?: string;
}): Promise<Diagnosis> {
  // A real Gemini image request can take close to a minute; keep the app from
  // timing out before the backend's 90s vision timeout completes.
  return request(() => api.post<Diagnosis>('/api/ai/diagnose', input, { timeout: 120_000 }));
}

function isRenderableDiagnosis(value: unknown): value is Diagnosis {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Diagnosis>;
  return (
    typeof item.id === 'string' &&
    typeof item.createdAt === 'string' &&
    Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.status === 'string' &&
    typeof item.result === 'object' &&
    item.result !== null &&
    typeof item.result.label === 'string'
  );
}

export async function listDiagnoses(limit = 20, offset = 0): Promise<DiagnosisList> {
  const data = await request<DiagnosisList>(() =>
    api.get<DiagnosisList>('/api/ai/diagnoses', { params: { limit, offset } }),
  );
  const items = Array.isArray(data.items) ? data.items.filter(isRenderableDiagnosis) : [];
  return {
    items,
    total: typeof data.total === 'number' ? data.total : items.length,
    limit: typeof data.limit === 'number' ? data.limit : limit,
    offset: typeof data.offset === 'number' ? data.offset : offset,
  };
}

export function getDiagnosis(diagnosisId: string): Promise<Diagnosis> {
  return request(() => api.get<Diagnosis>(`/api/ai/diagnoses/${diagnosisId}`));
}

export function deleteDiagnosis(diagnosisId: string): Promise<void> {
  return request(() => api.delete<void>(`/api/ai/diagnoses/${diagnosisId}`));
}

export { aiErrorKey, isRetryableAiError } from './aiErrors';
