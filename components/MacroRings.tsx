/**
 * MacroRings — the day's calories and macros as concentric rings, in the
 * style of the Fitness activity rings, with a value list beside them.
 *
 * Rings run outermost to innermost in the order of `metrics`. Each ring
 * animates its stroke-dashoffset on mount and when its value changes.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { theme } from '@/constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ── Props ──────────────────────────────────────────────────────────────────

export interface RingMetric {
  /** Row label, e.g. "Calories". */
  label: string;
  /** Unit shown after the value, e.g. "CAL" or "G". */
  unit: string;
  current: number;
  goal: number;
  /** Ring colour. */
  color: string;
  /** Brighter shade used for the value text. */
  textColor: string;
}

interface MacroRingsProps {
  metrics: RingMetric[];
}

// ── Geometry ───────────────────────────────────────────────────────────────

const SIZE = 150;
const STROKE = 13;
const GAP = 3;
const CENTER = SIZE / 2;

// ── One ring ───────────────────────────────────────────────────────────────

function Ring({ radius, ratio, color }: { radius: number; ratio: number; color: string }) {
  const circumference = 2 * Math.PI * radius;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: ratio,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [progress, ratio]);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <>
      <Circle
        cx={CENTER}
        cy={CENTER}
        r={radius}
        stroke={color}
        strokeOpacity={0.22}
        strokeWidth={STROKE}
        fill="none"
      />
      {ratio > 0 && (
        <AnimatedCircle
          cx={CENTER}
          cy={CENTER}
          r={radius}
          stroke={color}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation={-90}
          origin={`${CENTER}, ${CENTER}`}
        />
      )}
    </>
  );
}

// ── Component ──────────────────────────────────────────────────────────────

export default function MacroRings({ metrics }: MacroRingsProps) {
  return (
    <View style={styles.container}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {metrics.map((m, i) => (
          <Ring
            key={m.label}
            radius={CENTER - STROKE / 2 - i * (STROKE + GAP)}
            ratio={m.goal > 0 ? Math.min(Math.max(m.current / m.goal, 0), 1) : 0}
            color={m.color}
          />
        ))}
      </Svg>

      <View style={styles.list}>
        {metrics.map((m) => (
          <View key={m.label}>
            <Text style={styles.label}>{m.label}</Text>
            <Text style={[styles.value, { color: m.textColor }]} numberOfLines={1} adjustsFontSizeToFit>
              {Math.round(m.current)}/{Math.round(m.goal)}
              <Text style={styles.unit}> {m.unit}</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xl,
  },
  list: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  label: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  value: {
    fontFamily: 'ui-rounded',
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    lineHeight: 28,
  },
  unit: {
    fontSize: theme.fontSize.md,
  },
});
