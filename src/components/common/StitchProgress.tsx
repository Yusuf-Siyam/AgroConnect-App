import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { fontFamilies, theme } from '@/theme';
import { formatNumber } from '@/utils/units';
import { useTranslation } from '@/i18n';

import { Stitch } from './Stitch';

type Props = {
  current: number;
  target: number;
  color?: string;
  /** Max stitch marks shown (visual only). */
  maxMarks?: number;
  showNumbers?: boolean;
};

/** Group Buy progress as filled stitches toward the target, with numbers beside it. */
export function StitchProgress({
  current,
  target,
  color = theme.colors.primary,
  maxMarks = 16,
  showNumbers = true,
}: Props) {
  const { locale } = useTranslation();
  const safeTarget = target > 0 ? target : 0;
  const ratio = safeTarget > 0 ? Math.max(0, Math.min(current / safeTarget, 1)) : 0;
  const filled = Math.round(ratio * maxMarks);
  const empty = Math.max(0, maxMarks - filled);

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <View className="flex-1 flex-row items-center" style={{ gap: 4 }}>
          {Array.from({ length: maxMarks }).map((_, i) => {
            const isFilled = i < filled;
            return (
              <View
                key={i}
                style={{
                  flex: 1,
                  maxWidth: 14,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: isFilled ? color : '#DDE1D8',
                }}
              />
            );
          })}
        </View>
        {showNumbers ? (
          <AppText
            style={{
              fontFamily: fontFamilies.hind.semibold,
              fontSize: 13,
              lineHeight: 20,
              color: theme.colors.neel,
              fontVariant: ['tabular-nums'],
              minWidth: 56,
              textAlign: 'right',
            }}
          >
            {formatNumber(current, locale)}/{formatNumber(safeTarget, locale)}
          </AppText>
        ) : null}
      </View>
      <Stitch
        count={Math.min(maxMarks, 12)}
        color={safeTarget > 0 && current >= safeTarget ? color : '#DDE1D8'}
        length={6}
        gap={5}
      />
    </View>
  );
}
