import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { ORDER_STATUSES } from '@/features/orders/types';
import { VERIFICATION_STATUSES } from '@/features/transporter/types';
import { useTranslation, type TranslationKey } from '@/i18n';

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

/** Localized status chip; raw enum values are never rendered. */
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
  const tone =
    status === 'cancelled' || status === 'rejected' || status === 'failed'
      ? 'bg-danger-soft border border-danger/15 text-danger'
      : status === 'delivered' || status === 'successful' || status === 'active' || status === 'approved' || status === 'verified'
        ? 'bg-success-soft border border-primary/15 text-primary-dark'
        : status === 'pending' || status === 'open' || status === 'shipped' || status === 'collected' || status === 'initiated' || status === 'verification_pending'
          ? 'bg-warning-soft border border-warning/15 text-warning'
          : 'bg-surface-muted border border-line text-muted';

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${t('common.status')}: ${label}`}
      className={`self-start rounded-full px-3 py-1.5 ${tone}`}
    >
      <AppText variant="caption" className={`font-semibold ${tone.split(' ').pop() ?? 'text-muted'}`}>
        {label}
      </AppText>
    </View>
  );
}
