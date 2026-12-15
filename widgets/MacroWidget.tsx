/**
 * widgets/MacroWidget.tsx
 *
 * Home Screen widget showing today's calories and macros as concentric
 * rings (calories outermost, then carbs, fat and protein).
 *
 * The layout function runs in an isolated widget runtime: it can only use
 * Expo UI SwiftUI components and must not reference anything declared outside
 * itself, so colours and helpers live inside the function.
 */

import { Chart, Circle, HStack, Image, Link, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  fixedSize,
  offset,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type MacroWidgetProps = {
  calories: number;
  calorieGoal: number;
  carbs: number;
  carbsGoal: number;
  fat: number;
  fatGoal: number;
  protein: number;
  proteinGoal: number;
};

export const EMPTY_MACRO_WIDGET_PROPS: MacroWidgetProps = {
  calories: 0,
  calorieGoal: 0,
  carbs: 0,
  carbsGoal: 0,
  fat: 0,
  fatGoal: 0,
  protein: 0,
  proteinGoal: 0,
};

const MacroWidget = (props: MacroWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  const BACKGROUND = '#0D0D0F';
  const NO_GOALS = props.calorieGoal <= 0;

  // Outermost ring first. `track` is the same hue at low opacity.
  const METRICS = [
    { unit: 'CAL', value: props.calories, goal: props.calorieGoal, color: '#F60000', track: '#F6000038', text: '#FA114F' },
    { unit: 'CARBS', value: props.carbs, goal: props.carbsGoal, color: '#00DF00', track: '#00DF0038', text: '#A6FF00' },
    { unit: 'FAT', value: props.fat, goal: props.fatGoal, color: '#00BFE4', track: '#00BFE438', text: '#00FFF6' },
    { unit: 'PROTEIN', value: props.protein, goal: props.proteinGoal, color: '#A78AE7', track: '#A78AE738', text: '#A78AE7' },
  ];

  const fraction = (value: number, goal: number) =>
    goal > 0 ? Math.min(Math.max(value / goal, 0), 1) : 0;

  const isMedium = environment.widgetFamily === 'systemMedium';

  // Concentric rings. Each ring is two donut charts stacked: a full dim track,
  // and the progress arc on top (its remainder transparent).
  const OUTER = isMedium ? 112 : 104;
  const THICKNESS = 10;
  const GAP = 2;

  const cap = (color: string, x: number, y: number) => (
    <Circle
      modifiers={[
        foregroundStyle(color),
        frame({ width: THICKNESS, height: THICKNESS }),
        offset({ x, y }),
      ]}
    />
  );

  const rings = (
    <ZStack modifiers={[frame({ width: OUTER, height: OUTER })]}>
      {METRICS.map((m, i) => {
        const diameter = OUTER - i * 2 * (THICKNESS + GAP);
        const done = fraction(m.value, m.goal);
        const pieStyle = {
          innerRadius: (diameter / 2 - THICKNESS) / (diameter / 2),
          angularInset: 0,
          opacity: 1,
        };
        const size = frame({ width: diameter, height: diameter });
        // Round end caps are drawn as circles on the ring's centre line, so
        // every ring gets the same cap whatever its radius. (The chart's own
        // corner radius flattens on the tighter inner rings.)
        const mid = diameter / 2 - THICKNESS / 2;
        const angle = done * 2 * Math.PI;
        return (
          <ZStack key={m.unit} modifiers={[size]}>
            <Chart
              type="pie"
              animate={false}
              showLegend={false}
              data={[{ x: 'track', y: 1, color: m.track }]}
              pieStyle={{ ...pieStyle, cornerRadius: 0 }}
              modifiers={[size]}
            />
            {done > 0 && (
              <Chart
                type="pie"
                animate={false}
                showLegend={false}
                data={[
                  { x: 'done', y: done, color: m.color },
                  { x: 'rest', y: 1 - done, color: '#00000000' },
                ]}
                pieStyle={{ ...pieStyle, cornerRadius: 0 }}
                modifiers={[size]}
              />
            )}
            {done > 0 && done < 1 && cap(m.color, 0, -mid)}
            {done > 0 && done < 1 && cap(m.color, mid * Math.sin(angle), -mid * Math.cos(angle))}
          </ZStack>
        );
      })}
    </ZStack>
  );

  const valueLine = (m: (typeof METRICS)[number], size: number) => (
    <HStack key={m.unit} spacing={4} alignment="firstTextBaseline">
      <Text
        modifiers={[
          font({ size, weight: 'semibold', design: 'rounded' }),
          foregroundStyle(m.text),
          lineLimit(1),
          fixedSize(),
        ]}
      >
        {`${Math.round(m.value)}/${Math.round(m.goal)}`}
      </Text>
      <Text
        modifiers={[
          font({ size: size * 0.62, weight: 'bold', design: 'rounded' }),
          foregroundStyle(m.text),
          lineLimit(1),
          fixedSize(),
        ]}
      >
        {m.unit}
      </Text>
    </HStack>
  );

  const hint = (
    <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle('#9CA3AF')]}>
      Open app to sync
    </Text>
  );

  // Deep links into the app: add food for the current meal (see
  // app/quick-add.tsx), and the Weight tab for logging a weigh-in.
  const QUICK_ADD_URL = 'nutrition://quick-add';
  const WEIGHT_URL = 'nutrition://weight';

  const actionButton = (url: string, symbol: 'plus' | 'scalemass', color: string, fill: string) => (
    <Link destination={url}>
      <ZStack modifiers={[frame({ width: 44, height: 44 }), background(fill, shapes.circle())]}>
        <Image systemName={symbol} size={19} color={color} />
      </ZStack>
    </Link>
  );

  const actions = (
    <VStack spacing={10}>
      {actionButton(QUICK_ADD_URL, 'plus', '#00DF00', '#00DF0030')}
      {actionButton(WEIGHT_URL, 'scalemass', '#FFFFFF', '#FFFFFF24')}
    </VStack>
  );

  if (isMedium) {
    return (
      <HStack spacing={14} modifiers={[containerBackground(BACKGROUND, 'widget')]}>
        {rings}
        <VStack alignment="leading" spacing={4}>
          {NO_GOALS ? hint : METRICS.map((m) => valueLine(m, 16))}
        </VStack>
        {actions}
      </HStack>
    );
  }

  // Small widgets can't hold separate tap targets, so the whole widget is the
  // quick-add shortcut.
  return (
    <VStack
      spacing={8}
      modifiers={[containerBackground(BACKGROUND, 'widget'), widgetURL(QUICK_ADD_URL)]}
    >
      {rings}
      {NO_GOALS ? hint : valueLine(METRICS[0], 15)}
    </VStack>
  );
};

export default createWidget('MacroWidget', MacroWidget, EMPTY_MACRO_WIDGET_PROPS);
