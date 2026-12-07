export type PhotoStatusState = 'loading' | 'error' | 'disabled' | 'enabled';

export function photoStatusState(input: {
  isPending: boolean;
  isError: boolean;
  photoAdviceConfigured?: boolean | null;
}): PhotoStatusState {
  if (input.isPending) return 'loading';
  if (input.isError) return 'error';
  if (input.photoAdviceConfigured === true) return 'enabled';
  if (input.photoAdviceConfigured === false) return 'disabled';
  return 'loading';
}
