/**
 * AddedFoodSheet — batch-logging tray for the meal screen.
 *
 * Collapsed: a bar pinned to the bottom of the screen showing how many foods
 * are queued, their names, an expand button and a "Log Food" button.
 * Expanded: a page sheet with combined calories / macros, each queued food
 * with an editable amount, and swipe-left to remove.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '@/constants/theme';
import type { FoodEntry } from '@/types';

// ── Types ──────────────────────────────────────────────────────────────────

/** A food waiting in the tray to be logged. */
export interface QueuedFood {
  /** Stable key used to toggle the item from the list it was added from. */
  key: string;
  entry: Omit<FoodEntry, 'id' | 'createdAt'>;
}

interface AddedFoodSheetProps {
  items: QueuedFood[];
  /** Change the number of servings for a queued food. */
  onChangeServings: (key: string, servings: number) => void;
  onRemove: (key: string) => void;
  onLog: () => void;
  /** True while the batch is being written. */
  logging?: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Format a number with at most 2 decimals and no trailing zeros. */
function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** One decimal for grams, whole number for calories. */
function fmt1(n: number): string {
  return String(Math.round(n * 10) / 10);
}

/** Human-readable amount for a queued food, e.g. "3.5 oz" or "1.5×". */
export function amountLabel(entry: QueuedFood['entry']): string {
  const servings = entry.servings ?? 1;
  if (entry.servingAmount) {
    const unit = entry.servingUnit ? ` ${entry.servingUnit}` : '';
    return `${fmt(entry.servingAmount * servings)}${unit}`;
  }
  return `${fmt(servings)}×`;
}

function totalsOf(items: QueuedFood[]) {
  return items.reduce(
    (acc, { entry }) => {
      const s = entry.servings ?? 1;
      acc.calories += entry.calories * s;
      acc.protein += entry.protein * s;
      acc.fat += entry.fat * s;
      acc.carbs += entry.carbs * s;
      return acc;
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0 },
  );
}

/** Height of the collapsed bar (without the bottom safe-area inset). */
export const ADDED_FOOD_BAR_HEIGHT = 132;

// ── Component ──────────────────────────────────────────────────────────────

export default function AddedFoodSheet({
  items,
  onChangeServings,
  onRemove,
  onLog,
  logging = false,
}: AddedFoodSheetProps) {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);

  // Close the expanded sheet once the last item is removed
  useEffect(() => {
    if (items.length === 0) setExpanded(false);
  }, [items.length]);

  const totals = useMemo(() => totalsOf(items), [items]);

  if (items.length === 0) return null;

  const summary = items
    .map(({ entry }) => `${entry.name} ${amountLabel(entry)}`)
    .join(', ');

  const handleLog = () => {
    setExpanded(false);
    onLog();
  };

  return (
    <>
      {/* ── Collapsed bar ─────────────────────────────────────────────── */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + theme.spacing.md }]}>
        <Pressable style={styles.handleArea} onPress={() => setExpanded(true)} hitSlop={8}>
          <View style={styles.handle} />
        </Pressable>
        <Pressable style={styles.barRow} onPress={() => setExpanded(true)}>
          <View style={styles.barText}>
            <Text style={styles.barTitle}>Added Food</Text>
            <Text style={styles.barSummary} numberOfLines={1}>
              {summary}
            </Text>
          </View>
          <View style={styles.expandButton}>
            <Ionicons name="expand-outline" size={18} color={theme.colors.textPrimary} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{items.length}</Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          style={[styles.logButton, logging && styles.logButtonDisabled]}
          onPress={handleLog}
          disabled={logging}
        >
          <Text style={styles.logButtonText}>
            {logging ? 'Logging…' : `Log ${items.length} Food${items.length === 1 ? '' : 's'}`}
          </Text>
        </Pressable>
      </View>

      {/* ── Expanded sheet ────────────────────────────────────────────── */}
      <Modal
        visible={expanded}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setExpanded(false)}
      >
        <SafeAreaProvider>
        <GestureHandlerRootView style={styles.flex}>
          <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']}>
            <KeyboardAvoidingView
              style={styles.flex}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <View style={{ width: 24 }} />
                <Text style={styles.sheetTitle}>Added Food</Text>
                <Pressable onPress={() => setExpanded(false)} hitSlop={12}>
                  <Ionicons name="close" size={24} color={theme.colors.textPrimary} />
                </Pressable>
              </View>

              {/* Totals */}
              <View style={styles.totals}>
                <Total label="Calories" value={`${Math.round(totals.calories)} Cal`} color={theme.colors.calories} />
                <View style={styles.totalDivider} />
                <Total label="Protein" value={`${fmt1(totals.protein)} g`} color={theme.colors.protein} />
                <View style={styles.totalDivider} />
                <Total label="Fat" value={`${fmt1(totals.fat)} g`} color={theme.colors.fat} />
                <View style={styles.totalDivider} />
                <Total label="Carbs" value={`${fmt1(totals.carbs)} g`} color={theme.colors.carbs} />
              </View>

              <ScrollView
                style={styles.flex}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {items.map((item) => (
                  <QueuedRow
                    key={item.key}
                    item={item}
                    onChangeServings={onChangeServings}
                    onRemove={onRemove}
                  />
                ))}
                <Text style={styles.hint}>Swipe a food all the way left to remove it</Text>
              </ScrollView>

              <Pressable
                style={[styles.logButton, styles.sheetLogButton, logging && styles.logButtonDisabled]}
                onPress={handleLog}
                disabled={logging}
              >
                <Text style={styles.logButtonText}>
                  {`Log ${items.length} Food${items.length === 1 ? '' : 's'}`}
                </Text>
              </Pressable>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </GestureHandlerRootView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function Total({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.totalCell}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={[styles.totalValue, { color }]}>{value}</Text>
    </View>
  );
}

function QueuedRow({
  item,
  onChangeServings,
  onRemove,
}: {
  item: QueuedFood;
  onChangeServings: (key: string, servings: number) => void;
  onRemove: (key: string) => void;
}) {
  const { entry } = item;
  const servings = entry.servings ?? 1;
  const perServing = entry.servingAmount ?? 0;
  // The pill edits the total amount (e.g. ounces) when a serving size is
  // known, otherwise the number of servings.
  const displayValue = perServing > 0 ? perServing * servings : servings;
  const suffix = perServing > 0 ? entry.servingUnit ?? '' : '×';

  const [text, setText] = useState(fmt(displayValue));
  useEffect(() => setText(fmt(displayValue)), [displayValue]);

  const commit = () => {
    const n = parseFloat(text);
    if (Number.isNaN(n) || n <= 0) {
      setText(fmt(displayValue));
      return;
    }
    const next = perServing > 0 ? n / perServing : n;
    onChangeServings(item.key, Math.max(next, 0.01));
  };

  // Swipe-to-remove: there is no button to stop on. Dragging far enough arms
  // the removal, and letting go there removes the food; letting go sooner just
  // slides the row back. `armed` lives on the JS side so the release handler
  // sees the value from the end of the drag, not from the slide back.
  const rowWidth = useSharedValue(0);
  const armed = useRef(false);
  const setArmed = useCallback((next: boolean) => {
    armed.current = next;
    if (next) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, []);

  return (
    <ReanimatedSwipeable
      friction={1}
      // Never rest open: every release slides back (and removes, if armed)
      rightThreshold={100000}
      overshootRight
      overshootFriction={1}
      onSwipeableWillClose={() => {
        if (armed.current) {
          armed.current = false;
          onRemove(item.key);
        }
      }}
      renderRightActions={(_progress, translation) => (
        <RemoveStrip translation={translation} rowWidth={rowWidth} onArmedChange={setArmed} />
      )}
    >
      <View
        style={styles.row}
        onLayout={(e) => {
          rowWidth.value = e.nativeEvent.layout.width;
        }}
      >
        <View style={styles.rowLeft}>
          <Text style={styles.rowName} numberOfLines={2}>
            {entry.name}
          </Text>
          <Text style={styles.rowMeta}>{Math.round(entry.calories * servings)} Cal</Text>
        </View>
        <View style={styles.amountPill}>
          <TextInput
            style={styles.amountInput}
            value={text}
            onChangeText={setText}
            onEndEditing={commit}
            onBlur={commit}
            keyboardType="decimal-pad"
            returnKeyType="done"
            selectTextOnFocus
          />
          {suffix ? <Text style={styles.amountUnit}>{suffix}</Text> : null}
        </View>
      </View>
    </ReanimatedSwipeable>
  );
}

/** Fraction of the row a swipe must cover before letting go removes the food. */
const REMOVE_SWIPE_FRACTION = 0.4;

function isRemoveSwipe(translation: number, rowWidth: number): boolean {
  'worklet';
  return rowWidth > 0 && -translation > rowWidth * REMOVE_SWIPE_FRACTION;
}

/** The red strip that follows a queued row as it is swiped away. */
function RemoveStrip({
  translation,
  rowWidth,
  onArmedChange,
}: {
  /** The row's horizontal offset; negative while swiped left. */
  translation: SharedValue<number>;
  rowWidth: SharedValue<number>;
  onArmedChange: (armed: boolean) => void;
}) {
  useAnimatedReaction(
    () => isRemoveSwipe(translation.value, rowWidth.value),
    (now, prev) => {
      if (prev !== null && now !== prev) scheduleOnRN(onArmedChange, now);
    },
  );

  const strip = useAnimatedStyle(() => ({
    width: Math.max(0, -translation.value),
    opacity: isRemoveSwipe(translation.value, rowWidth.value) ? 1 : 0.55,
  }));

  const icon = useAnimatedStyle(() => ({
    transform: [
      { scale: withTiming(isRemoveSwipe(translation.value, rowWidth.value) ? 1.25 : 1, { duration: 120 }) },
    ],
  }));

  return (
    // Fixed width: the swipeable needs something to measure before it lets the row move
    <View style={styles.removeStripSlot}>
      <Animated.View style={[styles.removeStrip, strip]}>
        <Animated.View style={icon}>
          <Ionicons name="trash-outline" size={22} color="#fff" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },

  // Collapsed bar
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.surfaceElevated,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    paddingHorizontal: theme.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  barText: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  barTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  barSummary: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  expandButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.background,
  },
  logButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  logButtonDisabled: {
    opacity: 0.5,
  },
  logButtonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.background,
  },

  // Expanded sheet
  sheet: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
    marginTop: theme.spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  sheetTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  totals: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  totalCell: {
    flex: 1,
    alignItems: 'center',
  },
  totalDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: theme.colors.border,
  },
  totalLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  totalValue: {
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  rowLeft: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  rowName: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  rowMeta: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  amountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: 4,
  },
  amountInput: {
    minWidth: 28,
    textAlign: 'right',
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  amountUnit: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  removeStripSlot: {
    width: 72,
  },
  removeStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: theme.colors.danger,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: theme.spacing.xl,
    overflow: 'hidden',
  },
  hint: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textTertiary,
    textAlign: 'center',
    marginTop: theme.spacing.lg,
  },
  sheetLogButton: {
    marginHorizontal: theme.spacing.lg,
    marginVertical: theme.spacing.md,
  },
});
