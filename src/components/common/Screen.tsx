import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Screen({
  children,
  scroll = false,
  maxWidthClassName = 'max-w-none',
  contentClassName = '',
}: {
  children: ReactNode;
  scroll?: boolean;
  maxWidthClassName?: string;
  contentClassName?: string;
}) {
  const inner = (
    <View className={`w-full self-center ${maxWidthClassName} ${contentClassName}`}>{children}</View>
  );

  const content = scroll ? (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      {inner}
    </ScrollView>
  ) : (
    inner
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
