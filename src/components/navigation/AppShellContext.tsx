import { createContext, useContext } from 'react';

import type { RoleKey } from '@/theme';
import type { RoleNavConfig } from './navConfig';

export type AppShellContextValue = {
  role: RoleKey;
  config: RoleNavConfig;
  isDesktop: boolean;
};

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function AppShellProvider({ value, children }: { value: AppShellContextValue; children: React.ReactNode }) {
  return <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>;
}

export function useAppShell() {
  return useContext(AppShellContext);
}
