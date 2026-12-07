import { type ComponentProps } from 'react';

import { AppText } from '@/components/common/AppText';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatMoney } from '@/utils/units';

/** One place for BDT amount + unit formatting across buyer screens. */
export function PriceTag({
  amount,
  unit,
  currencyLabel,
  variant = 'body',
  className = '',
}: {
  amount: number;
  unit?: string;
  currencyLabel?: string;
  variant?: ComponentProps<typeof AppText>['variant'];
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const label = currencyLabel ?? t('common.currency');
  const unitLabel = unit ? t(`unit.${unit}` as TranslationKey) : undefined;
  const text = `${formatMoney(amount, locale, label)}${unitLabel ? ` / ${unitLabel}` : ''}`;

  return (
    <AppText variant={variant} className={className} accessibilityLabel={text}>
      {text}
    </AppText>
  );
}
