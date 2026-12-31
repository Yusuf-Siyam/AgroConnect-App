import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { fontFamilies, theme } from '@/theme';

import { Stitch } from './Stitch';

export type StitchTrackStep = {
  key: string;
  label: string;
};

type Props = {
  steps: StitchTrackStep[];
  /** Index of current/active step (0-based). */
  currentIndex: number;
  /** When true, the journey ended in rejection/cancellation at currentIndex. */
  rejected?: boolean;
  /** Role/status color for completed segments. */
  color?: string;
  /** Animate the newly completed stretch once. */
  animateCompletion?: boolean;
  /** Compact variant for cards. */
  compact?: boolean;
};

/**
 * One component for three journeys — order delivery, Harvest Calendar, and QR batch trace.
 * Completed stretches are stitched in the thread colour, upcoming in line colour,
 * and a rejected/cancelled journey ends in sindur.
 */
export function StitchTrack({
  steps,
  currentIndex,
  rejected = false,
  color = theme.colors.primary,
  animateCompletion = true,
  compact = false,
}: Props) {
  const safeCurrent = Math.max(0, Math.min(currentIndex, Math.max(steps.length - 1, 0)));
  const prevRef = useRef(safeCurrent);
  const anim = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => {
        if (mounted) setReduceMotion(Boolean(v));
      })
      .catch(() => {});
    const sub: any = (AccessibilityInfo as any).addEventListener?.('reduceMotionChanged', (v: boolean) => {
      setReduceMotion(Boolean(v));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    const prev = prevRef.current;
    if (animateCompletion && !reduceMotion && safeCurrent > prev) {
      anim.setValue(0);
      Animated.timing(anim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } else {
      anim.setValue(1);
    }
    prevRef.current = safeCurrent;
  }, [safeCurrent, animateCompletion, reduceMotion, anim]);

  const segments = Math.max(steps.length - 1, 0);

  return (
    <View className="gap-2">
      <View className="flex-row items-center">
        {steps.map((step, index) => {
          const isCompleted = index < safeCurrent;
          const isCurrent = index === safeCurrent;
          const isRejectedPoint = rejected && isCurrent;
          const dotColor = isRejectedPoint ? theme.colors.sindur : (isCompleted || isCurrent) ? color : theme.colors.line;
          const fillDot = isCompleted || isCurrent;
          const leftDone = index > 0 && index <= safeCurrent;
          const rightDone = index < safeCurrent;
          const leftColor = rejected && index === safeCurrent ? theme.colors.sindur : color;

          return (
            <View key={step.key} className="flex-1 items-center">
              <View className="w-full flex-row items-center">
                {index > 0 ? (
                  <View className="h-[2px] flex-1" style={{ backgroundColor: leftDone ? leftColor : theme.colors.line, overflow: 'hidden' }}>
                    {index === safeCurrent && animateCompletion && !reduceMotion ? (
                      <Animated.View
                        style={{
                          height: 2,
                          backgroundColor: rejected ? theme.colors.sindur : color,
                          width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                        }}
                      />
                    ) : null}
                  </View>
                ) : <View className="flex-1" />}
                <View
                  style={{
                    width: compact ? 12 : 14,
                    height: compact ? 12 : 14,
                    borderRadius: 999,
                    borderWidth: 2,
                    borderColor: dotColor,
                    backgroundColor: fillDot ? dotColor : theme.colors.surface,
                  }}
                />
                {index < steps.length - 1 ? (
                  <View className="h-[2px] flex-1" style={{ backgroundColor: rightDone ? (rejected && index + 1 === safeCurrent ? theme.colors.line : color) : theme.colors.line }} />
                ) : <View className="flex-1" />}
              </View>
            </View>
          );
        })}
      </View>

      <View className="flex-row items-start">
        {steps.map((step, index) => {
          const isCurrent = index === safeCurrent;
          const isCompleted = index < safeCurrent;
          const isRejectedPoint = rejected && isCurrent;
          const labelColor = isRejectedPoint ? theme.colors.sindur : (isCurrent || isCompleted) ? theme.colors.neel : theme.colors.subtle;
          return (
            <View key={`${step.key}-label`} className="flex-1 px-0.5">
              <AppText
                className="text-center"
                numberOfLines={2}
                style={{
                  fontFamily: isCurrent ? fontFamilies.hind.semibold : fontFamilies.hind.regular,
                  fontSize: compact ? 11 : 13,
                  lineHeight: compact ? 16 : 20,
                  color: labelColor,
                }}
              >
                {step.label}
              </AppText>
            </View>
          );
        })}
      </View>

      {segments > 0 ? (
        <View className="flex-row items-center px-2">
          {Array.from({ length: segments }).map((_, i) => {
            const done = i < safeCurrent;
            const isRejectedSeg = rejected && i === safeCurrent - 1;
            return (
              <View key={i} className="flex-1 items-center">
                <Stitch count={compact ? 3 : 4} color={done ? (isRejectedSeg ? theme.colors.sindur : color) : '#DDE1D8'} length={6} gap={4} />
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
