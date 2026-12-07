import { View } from 'react-native';
import { TextInput, type TextInputProps } from 'react-native';

import { theme } from '@/theme';

import { AppText } from './AppText';

export function TextField({
  label,
  error,
  placeholder,
  className = '',
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View className={`gap-2 ${className}`}>
      <AppText variant="label" className="text-ink/90">
        {label}
      </AppText>
      <TextInput
        {...props}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        className={`min-h-12 rounded-xl border bg-surface-muted px-4 py-3 text-base leading-6 text-ink ${
          error ? 'border-danger bg-danger-soft/30' : 'border-line focus:border-primary'
        }`}
        style={[{ textAlignVertical: props.multiline ? 'top' : 'center' }, style]}
      />
      {error ? <AppText variant="error">{error}</AppText> : null}
    </View>
  );
}
