import { useState } from 'react';
import { View } from 'react-native';
import { TextInput, type TextInputProps } from 'react-native';

import { fontFamilies, theme } from '@/theme';

import { AppText } from './AppText';

export function TextField({
  label,
  error,
  placeholder,
  className = '',
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);

  return (
    <View className={`gap-2 ${className}`}>
      <AppText variant="label" className="text-neel">
        {label}
      </AppText>
      <TextInput
        {...props}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.subtle}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={`min-h-[48px] rounded-[10px] border-2 bg-input-bg px-4 py-3 text-[15px] text-neel ${
          error ? 'border-sindur bg-sindur-tint/30' : focused ? 'border-[var(--thread,#126B47)]' : 'border-line'
        }`}
        style={[
          {
            textAlignVertical: props.multiline ? 'top' : 'center',
            fontFamily: fontFamilies.hind.regular,
            lineHeight: 24,
          },
          style,
        ]}
      />
      {error ? <AppText variant="error">{error}</AppText> : null}
    </View>
  );
}
