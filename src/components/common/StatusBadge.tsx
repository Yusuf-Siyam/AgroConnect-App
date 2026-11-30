import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { ORDER_STATUSES } from '@/features/orders/types';
import { VERIFICATION_STATUSES } from '@/features/transporter/types';
import { useTranslation, type TranslationKey } from '@/i18n';

const GROUP_STATUSES = ['open', 'successful', 'failed', 'cancelled'] as const;
const PRODUCT_STATUSES = ['draft', 'active', 'out_of_stock'] as const;

/** Localized status chip; raw enum values are never rendered. */
export function StatusBadge({
  status,
  kind = 'order',
}: {
  status: string;
  kind?: 'order' | 'group' | 'product' | 'verification';
}) {
  const { t } = useTranslation();
  const allowed =
    kind === 'order'
      ? (ORDER_STATUSES as readonly string[])
      : kind === 'group'
        ? GROUP_STATUSES
        : kind === 'product'
          ? PRODUCT_STATUSES
          : VERIFICATION_STATUSES;
  const key = (
    kind === 'verification' ? `transporter.verification.${status}` : `${kind}.status.${status}`
  ) as TranslationKey;
  const label = allowed.includes(status) ? t(key) : t('common.notAvailable');
  const tone =
    status === 'cancelled' || status === 'rejected' || status === 'failed'
      ? 'bg-danger/10 text-danger'
      : status === 'delivered' || status === 'successful' || status === 'active'
        ? 'bg-primary/10 text-primary'
        : 'bg-canvas text-muted';

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${t('common.status')}: ${label}`}
      className={`rounded-full px-3 py-1 ${tone}`}
    >
      <AppText variant="caption" className={`font-semibold ${tone.split(' ')[1]}`}>
        {label}
      </AppText>
    </View>
  );
}
