import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Screen({
  children,
  scroll = false,
  maxWidthClassName = 'max-w-none',
  contentClassName = '',
  bottomPadding = 96,
}: {
  children: ReactNode;
  scroll?: boolean;
  maxWidthClassName?: string;
  contentClassName?: string;
  bottomPadding?: number;
}) {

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
    <SafeAreaView className="flex-1 bg-kapor" style={{ flex: 1, minHeight: 0 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
        style={{ flex: 1, minHeight: 0 }}
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
