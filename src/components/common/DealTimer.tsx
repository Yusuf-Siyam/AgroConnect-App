import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useTranslation } from '@/i18n';
import { fontFamilies, theme } from '@/theme';

type Props = {
  expiresAt?: string | null;
  discountPercent: number;
  compact?: boolean;
};

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${minutes}:${pad(seconds)}`;
}

export function DealTimer({ expiresAt, discountPercent, compact = false }: Props) {
  const { t } = useTranslation();
  const expiryMs = useMemo(() => {
    if (!expiresAt) return NaN;
    const ms = new Date(expiresAt).getTime();
    return Number.isFinite(ms) ? ms : NaN;
  }, [expiresAt]);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!Number.isFinite(expiryMs)) return;
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [expiryMs]);

  // Also update once on mount/minute boundary feel by computing from Date.now() when expiry changes.
  useEffect(() => {
    setNow(Date.now());
  }, [expiryMs]);

  const remainingMs = Number.isFinite(expiryMs) ? expiryMs - now : NaN;
  const expired = !Number.isFinite(remainingMs) || remainingMs <= 0;

  return (
    <View
      className="self-start flex-row items-center gap-2 rounded-[10px] px-3 py-2"
      style={{ backgroundColor: theme.colors.holud }}
      accessibilityRole="text"
      accessibilityLabel={
        expired
          ? `${t('buyer.deals.discount', { value: discountPercent })}, ${t('buyer.deals.expired')}`
          : `${t('buyer.deals.discount', { value: discountPercent })}, ${formatRemaining(remainingMs)}`
      }
    >
      <AppText
        style={{
          fontFamily: fontFamilies.anek.semibold,
          fontSize: compact ? 13 : 15,
          lineHeight: compact ? 20 : 24,
          color: theme.colors.neel,
        }}
      >
        {t('buyer.deals.discount', { value: discountPercent })}
      </AppText>
      <View style={{ width: 1, height: 14, backgroundColor: 'rgba(23,34,77,0.25)' }} />
      <AppText
        style={{
          fontFamily: fontFamilies.hind.semibold,
          fontSize: compact ? 13 : 15,
          lineHeight: compact ? 20 : 24,
          color: theme.colors.neel,
          fontVariant: ['tabular-nums'],
        }}
      >
        {expired ? t('buyer.deals.expired') : formatRemaining(remainingMs)}
      </AppText>
    </View>
  );
}
