import { Platform, Text as RNText, type TextProps } from 'react-native';

import { useTranslation } from '@/i18n';

type Variant =
  | 'pageTitle'
  | 'sectionTitle'
  | 'cardTitle'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'label'
  | 'caption'
  | 'error'
  | 'statValue';

const variantClasses: Record<Variant, string> = {
  pageTitle: 'text-3xl font-bold leading-9 tracking-tight text-ink',
  sectionTitle: 'text-xl font-semibold leading-7 text-ink',
  cardTitle: 'text-lg font-semibold leading-7 text-ink',
  title: 'text-2xl font-bold leading-8 text-ink',
  subtitle: 'text-base leading-6 text-muted',
  body: 'text-base leading-6 text-ink',
  label: 'text-sm font-semibold leading-5 text-ink',
  caption: 'text-sm leading-5 text-muted',
  error: 'text-sm leading-5 text-danger',
  statValue: 'text-3xl font-bold leading-9 tracking-tight text-ink tabular-nums',
};

export function AppText({
  variant = 'body',
  className = '',
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  const { locale } = useTranslation();

  return (
    <RNText
      {...props}
      lang={Platform.OS === 'web' ? (locale === 'bn' ? 'bn-BD' : 'en-GB') : undefined}
      className={`${variantClasses[variant]} ${className}`}
      style={[{ textAlign: 'left' }, style]}
    />
  );
}
