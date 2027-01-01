import { View, type ViewStyle } from 'react-native';

type StitchProps = {
  /** Number of dashes. Keep reasonable for list performance. */
  count?: number;
  /** 'horizontal' renders a row, 'vertical' renders a column. */
  orientation?: 'horizontal' | 'vertical';
  /** Dash color. Defaults to role thread CSS var fallback. */
  color?: string;
  /** Dash length in px. */
  length?: number;
  /** Dash thickness in px. */
  thickness?: number;
  /** Gap between dashes in px. */
  gap?: number;
  className?: string;
  style?: ViewStyle;
};

/**
 * Nakshi kantha running stitch motif.
 * Built from Views (dashed borders render inconsistently on native).
 * Use only on: sidebar edge, active nav marker, StitchTrack, StitchProgress,
 * transporter route card, LotCard perforation, and empty-state frames.
 */
export function Stitch({
  count = 6,
  orientation = 'horizontal',
  color,
  length = 7,
  thickness = 2,
  gap = 5,
  className = '',
  style,
}: StitchProps) {
  const isHorizontal = orientation === 'horizontal';
  // Cap count to avoid perf issues in lists.
  const safeCount = Math.max(1, Math.min(count, 40));
  const dashColor = color ?? '#126B47';

  return (
    <View
      aria-hidden
      className={className}
      style={[
        {
          flexDirection: isHorizontal ? 'row' : 'column',
          alignItems: 'center',
          gap,
          flexWrap: isHorizontal ? 'wrap' : 'nowrap',
          justifyContent: 'center',
          maxWidth: '100%',
        },
        style,
      ]}
    >
      {Array.from({ length: safeCount }).map((_, i) => (
        <View
          key={i}
          style={{
            width: isHorizontal ? length : thickness,
            height: isHorizontal ? thickness : length,
            borderRadius: thickness,
            backgroundColor: dashColor as any,
          }}
        />
      ))}
    </View>
  );
}
