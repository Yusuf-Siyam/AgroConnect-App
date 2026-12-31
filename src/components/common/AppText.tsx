import { Platform, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { useTranslation } from '@/i18n';
import { fontFamilies } from '@/theme';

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

type VariantConfig = {
  className: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  color: string;
  tabularNums?: boolean;
};

const anek = fontFamilies.anek;
const hind = fontFamilies.hind;

// Nakshi Haat type scale:
// page title 26/36, section 18/28, big number 32/44, body 15/24, label 13/20.
// Titles/prices/KPI numbers use Anek Bangla; everything else uses Hind Siliguri.
const variantConfig: Record<Variant, VariantConfig> = {
  pageTitle: {
    className: 'text-neel',
    fontFamily: anek.bold,
    fontSize: 26,
    lineHeight: 36,
    color: '#17224D',
  },
  sectionTitle: {
    className: 'text-neel',
    fontFamily: anek.semibold,
    fontSize: 18,
    lineHeight: 28,
    color: '#17224D',
  },
  cardTitle: {
    className: 'text-neel',
    fontFamily: anek.semibold,
    fontSize: 18,
    lineHeight: 28,
    color: '#17224D',
  },
  title: {
    className: 'text-neel',
    fontFamily: anek.bold,
    fontSize: 26,
    lineHeight: 36,
    color: '#17224D',
  },
  subtitle: {
    className: 'text-muted',
    fontFamily: hind.regular,
    fontSize: 15,
    lineHeight: 24,
    color: '#4A5375',
  },
  body: {
    className: 'text-neel',
    fontFamily: hind.regular,
    fontSize: 15,
    lineHeight: 24,
    color: '#17224D',
  },
  label: {
    className: 'text-neel',
    fontFamily: hind.semibold,
    fontSize: 13,
    lineHeight: 20,
    color: '#17224D',
  },
  caption: {
    className: 'text-subtle',
    fontFamily: hind.regular,
    fontSize: 13,
    lineHeight: 20,
    color: '#5F6785',
  },
  error: {
    className: 'text-sindur',
    fontFamily: hind.medium,
    fontSize: 13,
    lineHeight: 20,
    color: '#B4302F',
  },
  statValue: {
    className: 'text-neel',
    fontFamily: anek.bold,
    fontSize: 32,
    lineHeight: 44,
    color: '#17224D',
    tabularNums: true,
  },
};

export function AppText({
  variant = 'body',
  className = '',
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  const { locale } = useTranslation();
  const cfg = variantConfig[variant];

  // fontVariant tabular-nums only on Anek text (Hind has no tabular figures).
  const fontVariant: TextStyle['fontVariant'] = cfg.tabularNums ? ['tabular-nums'] : undefined;

  return (
    <RNText
      {...props}
      lang={Platform.OS === 'web' ? (locale === 'bn' ? 'bn-BD' : 'en-GB') : undefined}
      className={`${cfg.className} ${className}`}
      style={[
        {
          fontFamily: cfg.fontFamily,
          fontSize: cfg.fontSize,
          lineHeight: cfg.lineHeight,
          color: cfg.color,
          textAlign: 'left',
          // Never apply letterSpacing to Bangla text; we apply none globally.
          ...(fontVariant ? { fontVariant } : null),
        },
        style,
      ]}
    />
  );
}
