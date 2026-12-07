export type UploadStatusState = 'loading' | 'error' | 'disabled' | 'enabled';

export function uploadStatusState(input: {
  isPending: boolean;
  isError: boolean;
  enabled?: boolean | null;
}): UploadStatusState {
  if (input.isPending) return 'loading';
  if (input.isError) return 'error';
  if (input.enabled === true) return 'enabled';
  if (input.enabled === false) return 'disabled';
  return 'loading';
}
