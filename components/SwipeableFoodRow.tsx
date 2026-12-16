/**
 * SwipeableFoodRow — wraps a food row with swipe-left actions.
 *
 * A short swipe reveals Delete, Edit and Add buttons. Swiping most of the way
 * across "arms" Add: it stretches over the other two, and releasing adds the
 * food without tapping anything (as in Mail's full-swipe action).
 */

import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '@/constants/theme';

// ── Layout ─────────────────────────────────────────────────────────────────

const BUTTON_WIDTH = 52;
const GAP = theme.spacing.sm;
/** Resting width of the revealed actions: each button and the gap before it. */
const actionsWidthFor = (buttons: number) => (BUTTON_WIDTH + GAP) * buttons;
/** Fraction of the row's width a swipe must cover to arm the full-swipe Add. */
const FULL_SWIPE_FRACTION = 0.65;
/** …and it must also be at least this far past the buttons' resting position. */
const FULL_SWIPE_MARGIN = 48;

/** Whether a swipe has gone far enough that releasing it should add the food. */
function isFullSwipe(translation: number, rowWidth: number, actionsWidth: number): boolean {
  'worklet';
  if (rowWidth <= 0) return false;
  return -translation > Math.max(rowWidth * FULL_SWIPE_FRACTION, actionsWidth + FULL_SWIPE_MARGIN);
}

// Only one row stays open at a time
let openRow: SwipeableMethods | null = null;

// ── Props ──────────────────────────────────────────────────────────────────

interface SwipeableFoodRowProps {
  /** The row itself. */
  children: React.ReactNode;
  /** Used in the buttons' accessibility labels. */
  name: string;
  /** Add button, and the full swipe. */
  onAdd: () => void;
  /** Left out for a food with nothing saved to edit (the button is not shown). */
  onEdit?: () => void;
  /** Left out for a food with nothing saved to delete (the button is not shown). */
  onDelete?: () => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function SwipeableFoodRow({
  children,
  name,
  onAdd,
  onEdit,
  onDelete,
}: SwipeableFoodRowProps) {
  const swipeable = useRef<SwipeableMethods>(null);
  const rowWidth = useSharedValue(0);
  // Whether the swipe is currently past the full-swipe point. Kept on the JS
  // side so the release handler sees the value from the end of the drag, not
  // from the settle animation that follows it.
  const armed = useRef(false);

  const setArmed = useCallback((next: boolean) => {
    armed.current = next;
    if (next) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, []);

  const close = useCallback(() => swipeable.current?.close(), []);

  const run = useCallback(
    (action: () => void) => {
      close();
      action();
    },
    [close],
  );

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      friction={1}
      rightThreshold={40}
      overshootRight
      overshootFriction={1}
      containerStyle={styles.container}
      onSwipeableWillOpen={() => {
        // Any other row left open closes as this one is swiped
        if (openRow && openRow !== swipeable.current) openRow.close();
        if (armed.current) {
          // Full swipe: add straight away and slide back
          armed.current = false;
          openRow = null;
          run(onAdd);
          return;
        }
        openRow = swipeable.current;
      }}
      onSwipeableWillClose={() => {
        if (openRow === swipeable.current) openRow = null;
      }}
      renderRightActions={(_progress, translation) => (
        <Actions
          name={name}
          translation={translation}
          rowWidth={rowWidth}
          onArmedChange={setArmed}
          onAdd={() => run(onAdd)}
          onEdit={onEdit && (() => run(onEdit))}
          onDelete={onDelete && (() => run(onDelete))}
        />
      )}
    >
      <View
        onLayout={(e) => {
          rowWidth.value = e.nativeEvent.layout.width;
        }}
      >
        {children}
      </View>
    </ReanimatedSwipeable>
  );
}

// ── Actions ────────────────────────────────────────────────────────────────

interface ActionsProps {
  name: string;
  /** The row's horizontal offset; negative while swiped left. */
  translation: SharedValue<number>;
  rowWidth: SharedValue<number>;
  onArmedChange: (armed: boolean) => void;
  onAdd: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

function Actions({
  name,
  translation,
  rowWidth,
  onArmedChange,
  onAdd,
  onEdit,
  onDelete,
}: ActionsProps) {
  const [armed, setArmed] = useState(false);
  const actionsWidth = actionsWidthFor(1 + (onEdit ? 1 : 0) + (onDelete ? 1 : 0));

  const handleArmed = useCallback(
    (next: boolean) => {
      setArmed(next);
      onArmedChange(next);
    },
    [onArmedChange],
  );

  useAnimatedReaction(
    () => isFullSwipe(translation.value, rowWidth.value, actionsWidth),
    (now, prev) => {
      if (prev !== null && now !== prev) scheduleOnRN(handleArmed, now);
    },
  );

  // The buttons follow the row's edge as it is dragged past their resting width
  // and fade out when the row is closed, so they don't show at its rounded corners
  const stretch = useAnimatedStyle(() => ({
    width: Math.max(actionsWidth, -translation.value),
    opacity: Math.min(1, Math.max(0, -translation.value / 16)),
  }));

  // Once armed, Delete and Edit fold away so Add fills the space
  const secondary = useAnimatedStyle(() => {
    const isArmed = isFullSwipe(translation.value, rowWidth.value, actionsWidth);
    return {
      width: withTiming(isArmed ? 0 : BUTTON_WIDTH, { duration: 120 }),
      marginRight: withTiming(isArmed ? 0 : GAP, { duration: 120 }),
      opacity: withTiming(isArmed ? 0 : 1, { duration: 120 }),
    };
  });

  return (
    // Fixed width: the swipeable measures this to decide how far the row opens
    <View style={{ width: actionsWidth }}>
      <Animated.View style={[styles.actionsInner, stretch]}>
        {onDelete && (
          <Animated.View style={secondary}>
            <Pressable
              style={[styles.button, styles.deleteButton]}
              onPress={onDelete}
              accessibilityLabel={`Delete ${name}`}
            >
              <Ionicons name="trash-outline" size={20} color="#fff" />
            </Pressable>
          </Animated.View>
        )}
        {onEdit && (
          <Animated.View style={secondary}>
            <Pressable
              style={[styles.button, styles.editButton]}
              onPress={onEdit}
              accessibilityLabel={`Edit ${name}`}
            >
              <Ionicons name="pencil" size={20} color={theme.colors.textPrimary} />
            </Pressable>
          </Animated.View>
        )}
        <Pressable
          style={[styles.button, styles.addButton]}
          onPress={onAdd}
          accessibilityLabel={`Add ${name}`}
        >
          <Ionicons name={armed ? 'checkmark' : 'add'} size={24} color={theme.colors.background} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.sm,
  },
  actionsInner: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    paddingLeft: GAP,
  },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.borderRadius.md,
  },
  deleteButton: {
    backgroundColor: theme.colors.danger,
  },
  editButton: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  addButton: {
    backgroundColor: theme.colors.accent,
  },
});
