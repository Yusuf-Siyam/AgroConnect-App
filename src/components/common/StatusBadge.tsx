import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { ORDER_STATUSES } from '@/features/orders/types';
import { VERIFICATION_STATUSES } from '@/features/transporter/types';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, statusColors, theme } from '@/theme';

const GROUP_STATUSES = ['open', 'successful', 'failed', 'cancelled'] as const;
const PRODUCT_STATUSES = ['draft', 'active', 'out_of_stock'] as const;
const MODERATION_STATUSES = ['pending', 'approved', 'hidden', 'rejected'] as const;
const REPORT_STATUSES = ['open', 'in_review', 'resolved', 'dismissed'] as const;
const PAYMENT_STATUSES = [
  'initiated',
  'verification_pending',
  'verified',
  'failed',
  'refunded',
] as const;

type Tone = { bg: string; dot: string; border: string };

function toneFor(status: string): Tone {
  // Status colours never change with role.
  if (status === 'cancelled' || status === 'rejected' || status === 'failed' || status === 'hidden') {
    return { bg: theme.colors.sindurTint, dot: statusColors.rejected, border: '#F2CFCB' };
  }
  if (
    status === 'delivered' ||
    status === 'successful' ||
    status === 'active' ||
    status === 'approved' ||
    status === 'verified' ||
    status === 'resolved'
  ) {
    return { bg: '#E3F1E9', dot: statusColors.done, border: '#CBE3D6' };
  }
  if (
    status === 'shipped' ||
    status === 'collected' ||
    status === 'in_review'
  ) {
    return { bg: '#E0F0F6', dot: statusColors.inTransit, border: '#C6DFEA' };
  }
  if (
    status === 'pending' ||
    status === 'open' ||
    status === 'initiated' ||
    status === 'verification_pending' ||
    status === 'draft' ||
    status === 'out_of_stock'
  ) {
    return { bg: theme.colors.holudTint, dot: statusColors.pending, border: '#F4E2A8' };
  }
  return { bg: '#F0F2EF', dot: theme.colors.subtle, border: theme.colors.line };
}

/** Localized status chip: coloured dot + label on tinted background with neel text. Never colour alone. */
export function StatusBadge({
  status,
  kind = 'order',
}: {
  status: string;
  kind?: 'order' | 'group' | 'product' | 'verification' | 'moderation' | 'report' | 'payment';
}) {
  const { t } = useTranslation();
  const allowed =
    kind === 'order'
      ? (ORDER_STATUSES as readonly string[])
      : kind === 'group'
        ? GROUP_STATUSES
        : kind === 'product'
          ? PRODUCT_STATUSES
          : kind === 'verification'
            ? VERIFICATION_STATUSES
            : kind === 'moderation'
              ? MODERATION_STATUSES
              : kind === 'payment'
                ? PAYMENT_STATUSES
                : REPORT_STATUSES;
  const key = (
    kind === 'verification'
      ? `transporter.verification.${status}`
      : kind === 'moderation'
        ? `admin.moderation.${status}`
        : kind === 'payment'
          ? `admin.payment.status.${status}`
          : `${kind}.status.${status}`
  ) as TranslationKey;
  const label = allowed.includes(status) ? t(key) : t('common.notAvailable');
  const tone = toneFor(status);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${t('common.status')}: ${label}`}
      className="self-start flex-row items-center gap-2 rounded-full px-3 py-1.5"
      style={{ backgroundColor: tone.bg, borderColor: tone.border, borderWidth: 1 }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone.dot }} />
      <AppText
        variant="caption"
        style={{ color: theme.colors.neel, fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20 }}
      >
        {label}
      </AppText>
    </View>
  );
}
