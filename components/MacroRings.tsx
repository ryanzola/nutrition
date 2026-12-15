/**
 * MacroRings — the day's calories and macros as concentric rings, in the
 * style of the Fitness activity rings, with a value list beside them.
 *
 * Rings run outermost to innermost in the order of `metrics`. Each ring
 * animates its stroke-dashoffset on mount and when its value changes.
 */

import React, { useEffect, useRef, useState } from 'react';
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

const GAP = 3;

/** Compact: rings beside a single-column list (phone-width cards). */
const COMPACT = { size: 150, stroke: 13 };
/** Roomy: larger rings on the left; the first metric on its own row, the rest in a row beneath. */
const ROOMY = { size: 190, stroke: 17 };
/** Card width at which the roomy layout takes over. */
const ROOMY_MIN_WIDTH = 480;

// ── One ring ───────────────────────────────────────────────────────────────

function Ring({
  center,
  radius,
  stroke,
  ratio,
  color,
}: {
  center: number;
  radius: number;
  stroke: number;
  ratio: number;
  color: string;
}) {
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
        cx={center}
        cy={center}
        r={radius}
        stroke={color}
        strokeOpacity={0.22}
        strokeWidth={stroke}
        fill="none"
      />
      {ratio > 0 && (
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation={-90}
          origin={`${center}, ${center}`}
        />
      )}
    </>
  );
}

// ── Component ──────────────────────────────────────────────────────────────

export default function MacroRings({ metrics }: MacroRingsProps) {
  // Lay out from the width the card is actually given, not the device.
  const [width, setWidth] = useState(0);
  const roomy = width >= ROOMY_MIN_WIDTH;
  const { size, stroke } = roomy ? ROOMY : COMPACT;
  const center = size / 2;

  const rings = (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {metrics.map((m, i) => (
        <Ring
          key={m.label}
          center={center}
          stroke={stroke}
          radius={center - stroke / 2 - i * (stroke + GAP)}
          ratio={m.goal > 0 ? Math.min(Math.max(m.current / m.goal, 0), 1) : 0}
          color={m.color}
        />
      ))}
    </Svg>
  );

  const values = metrics.map((m, i) => (
    <View key={m.label} style={roomy ? (i === 0 ? styles.gridLead : styles.gridItem) : undefined}>
      <Text style={[styles.label, roomy && styles.labelRoomy]}>{m.label}</Text>
      <Text
        style={[styles.value, roomy && styles.valueRoomy, { color: m.textColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {Math.round(m.current)}/{Math.round(m.goal)}
        <Text style={roomy ? styles.unitRoomy : styles.unit}> {m.unit}</Text>
      </Text>
    </View>
  ));

  return (
    <View
      style={[styles.container, roomy && styles.containerRoomy]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {roomy ? <View style={styles.ringsHalf}>{rings}</View> : rings}
      <View style={roomy ? styles.grid : styles.list}>{values}</View>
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
  containerRoomy: {
    gap: 0,
    paddingVertical: theme.spacing.lg,
  },
  ringsHalf: {
    flex: 2,
    alignItems: 'center',
  },
  list: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  grid: {
    flex: 3,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: theme.spacing.xl,
  },
  gridLead: {
    width: '100%',
  },
  gridItem: {
    width: '33.33%',
    paddingRight: theme.spacing.sm,
  },
  labelRoomy: {
    fontSize: theme.fontSize.md,
  },
  valueRoomy: {
    lineHeight: 30,
  },
  unitRoomy: {
    fontSize: theme.fontSize.md,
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
