import { ActivityIndicator, Pressable, View } from 'react-native';

import { theme } from '@/theme';

import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

const variantClasses: Record<Variant, string> = {
  primary: 'border border-primary-dark bg-primary',
  secondary: 'border border-primary/20 bg-primary-soft',
  outline: 'border border-line bg-surface',
  danger: 'border border-danger bg-danger',
  ghost: 'border border-transparent bg-transparent',
};

const labelClasses: Record<Variant, string> = {
  primary: 'text-white',
  secondary: 'text-primary-dark',
  outline: 'text-ink',
  danger: 'text-white',
  ghost: 'text-primary-dark',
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
      className={`min-h-12 items-center justify-center rounded-xl px-5 py-3 shadow-sm ${variantClasses[variant]} ${
        inactive ? 'opacity-55' : 'active:opacity-90'
      } ${className}`}
    >
      <View className="flex-row items-center gap-2">
        {loading ? (
          <ActivityIndicator
            color={
              variant === 'outline' || variant === 'secondary' || variant === 'ghost'
                ? theme.colors.primaryDark
                : theme.colors.surface
            }
          />
        ) : null}
        <AppText className={`font-semibold ${labelClasses[variant]}`}>{label}</AppText>
      </View>
    </Pressable>
  );
}
