import { View } from 'react-native';

/** Static loading placeholder; no animation or platform-specific APIs. */
export function Skeleton({
  height = 16,
  width = '100%',
  className = '',
}: {
  height?: number;
  width?: number | `${number}%`;
  className?: string;
}) {
  return (
    <View
      accessibilityRole="none"
      accessible={false}
      style={{ height, width }}
      className={`rounded-lg bg-line/70 ${className}`}
    />
  );
}
