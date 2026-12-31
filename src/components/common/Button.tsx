import { ActivityIndicator, Pressable, View } from 'react-native';

import { fontFamilies, theme } from '@/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

const variantClasses: Record<Variant, string> = {
  // primary uses the role thread via CSS var `--thread` (set by role layout).
  primary: 'border border-transparent bg-[var(--thread,#126B47)]',
  secondary: 'border border-transparent bg-[var(--thread-tint,#E3F1E9)]',
  outline: 'border border-line bg-surface',
  danger: 'border border-sindur bg-transparent',
  ghost: 'border border-transparent bg-transparent',
};

const labelColor: Record<Variant, string> = {
  primary: '#FFFFFF',
  secondary: theme.colors.neel,
  outline: theme.colors.neel,
  danger: theme.colors.sindur,
  ghost: theme.colors.neel,
};

export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  testID,
  className = '',
  accessibilityLabel,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  testID?: string;
  className?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      className={`min-h-[48px] items-center justify-center rounded-[10px] px-5 py-3 ${variantClasses[variant]} ${
        inactive ? 'opacity-55' : 'active:opacity-85'
      } ${className}`}
      style={({ pressed, hovered }) => [
        !inactive && hovered ? { opacity: 0.92 } : null,
        !inactive && pressed ? { transform: [{ scale: 0.99 }] } : null,
      ]}
    >
      <View className="flex-row items-center gap-2">
        {loading ? (
          <ActivityIndicator
            color={variant === 'primary' ? '#FFFFFF' : theme.colors.neel}
          />
        ) : null}
        <AppText
          className="text-center"
          style={{ fontFamily: fontFamilies.hind.semibold, color: labelColor[variant], fontSize: 15, lineHeight: 24 }}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
