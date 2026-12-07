import { View } from 'react-native';

import { Button } from '@/components/common/Button';
import { AppText } from '@/components/common/AppText';
import { useTranslation } from '@/i18n';

/** Shared +/- control with localized accessibility labels and pending state. */
export function QuantityStepper({
  value,
  min,
  max,
  onChange,
  disabled = false,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const valueLabel = t('common.quantityValue', { value });

  return (
    <View className="flex-row items-center gap-3" accessibilityRole="none" accessibilityLabel={valueLabel}>
      <Button
        label={t('common.decrease')}
        accessibilityLabel={t('common.decrease')}
        accessibilityHint={t('common.quantityHint', { value: Math.max(min, value - 1) })}
        variant="outline"
        className="min-h-11 min-w-11 px-0"
        disabled={disabled || value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <View className="min-w-12 items-center rounded-xl bg-surface-muted px-3 py-2">
        <AppText className="font-semibold tabular-nums text-ink" accessibilityLabel={valueLabel}>
          {value}
        </AppText>
      </View>
      <Button
        label={t('common.increase')}
        accessibilityLabel={t('common.increase')}
        accessibilityHint={t('common.quantityHint', { value: Math.min(max, value + 1) })}
        variant="outline"
        className="min-h-11 min-w-11 px-0"
        disabled={disabled || value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
      />
    </View>
  );
}
