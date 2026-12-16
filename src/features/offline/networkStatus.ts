/** Shared offline write gate. Reads and cached screens stay available. */
export const OFFLINE_WRITE_BLOCKED = 'OFFLINE_WRITE_BLOCKED';

let writeBlocked = false;

export function setOfflineWriteBlock(blocked: boolean): void {
  writeBlocked = blocked;
}

export function isWriteBlocked(): boolean {
  return writeBlocked;
}

export function isWriteMethod(method: string | undefined): boolean {
  if (!method) return false;
  return !['get', 'head', 'options'].includes(method.toLowerCase());
}

export type OfflineWriteError = Error & {
  code: typeof OFFLINE_WRITE_BLOCKED;
  config: { method?: string };
};

export function createOfflineWriteError(method?: string): OfflineWriteError {
  return Object.assign(new Error('Offline writes are not queued'), {
    code: 'OFFLINE_WRITE_BLOCKED' as const,
    config: { method },
  });
}

/** Direct-call guard for the rare write path that does not use the REST client. */
export function assertOnlineForWrite(method = 'write'): void {
  if (isWriteBlocked()) throw createOfflineWriteError(method);
}
