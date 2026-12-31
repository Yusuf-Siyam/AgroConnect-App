import { vars } from 'nativewind';

import { roleThreads, type RoleKey } from './index';

/** CSS variable names used by NativeWind/tailwind for role thread theming. */
export const threadVarNames = {
  thread: '--thread',
  threadOnNeel: '--thread-on-neel',
  threadTint: '--thread-tint',
} as const;

/** Returns a NativeWind vars() style object for a role's thread colors. */
export function threadVars(role: RoleKey) {
  const t = roleThreads[role];
  return vars({
    [threadVarNames.thread]: t.onLight,
    [threadVarNames.threadOnNeel]: t.onNeel,
    [threadVarNames.threadTint]: t.tint,
  });
}

export function getThread(role: RoleKey) {
  return roleThreads[role];
}
