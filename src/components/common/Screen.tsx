import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppShell } from '@/components/navigation/AppShellContext';

export function Screen({
  children,
  scroll = false,
  maxWidthClassName = 'max-w-none',
  contentClassName = '',
  bottomPadding = 96,
  footer,
}: {
  children: ReactNode;
  scroll?: boolean;
  maxWidthClassName?: string;
  contentClassName?: string;
  bottomPadding?: number;
  footer?: ReactNode;
}) {
  const shell = useAppShell();
  // When inside AppShell, the shell handles top safe area/header; avoid double top inset.
  const edges = shell ? (['left', 'right', 'bottom'] as const) : (['top', 'left', 'right', 'bottom'] as const);

  const inner = (
    <View
      className={`w-full self-center ${maxWidthClassName} ${contentClassName}`}
      style={{ minHeight: 0 }}
    >
      {children}
    </View>
  );

  const content = scroll ? (
    <ScrollView
      style={{ flex: 1, minHeight: 0 }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: bottomPadding }}
      keyboardShouldPersistTaps="handled"
    >
      {inner}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, minHeight: 0 }}>{inner}</View>
  );

  return (
    <SafeAreaView className="flex-1 bg-kapor" edges={edges as any} style={{ flex: 1, minHeight: 0 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
        style={{ flex: 1, minHeight: 0 }}
      >
        {content}
        {footer ? <View>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
