/**
 * app/quick-add.tsx
 *
 * Deep-link target for the Home Screen widget's "+" button
 * (nutrition://quick-add). Presented as a sheet over the Tracker that asks
 * which meal the food is for, then opens that meal's add-food screen.
 */

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { MEAL_ICONS, MEAL_LABELS, MEAL_TYPES } from '@/constants/defaults';
import { theme } from '@/constants/theme';
import { MEAL_ICON_COLORS } from '@/components/MealCategory';
import type { MealType } from '@/types';

/** The meal that best fits the current time of day; shown with a "Now" tag. */
function mealForNow(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snacks';
}

export default function QuickAdd() {
  const suggested = mealForNow();

  return (
    <View style={styles.sheet}>
      <Text style={styles.title}>Add food to</Text>
      {MEAL_TYPES.map((mealType) => {
        const color = MEAL_ICON_COLORS[mealType];
        return (
          <Pressable
            key={mealType}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => router.replace({ pathname: '/meal/[mealType]', params: { mealType } })}
          >
            <View style={[styles.iconCircle, { backgroundColor: `${color}22` }]}>
              <Ionicons
                name={MEAL_ICONS[mealType] as keyof typeof Ionicons.glyphMap}
                size={18}
                color={color}
              />
            </View>
            <Text style={styles.label}>{MEAL_LABELS[mealType]}</Text>
            {mealType === suggested && <Text style={styles.nowTag}>Now</Text>}
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxxl,
    gap: theme.spacing.sm,
  },
  title: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
  },
  rowPressed: {
    opacity: 0.7,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  nowTag: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
  },
});
