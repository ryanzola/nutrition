/**
 * app/quick-add.tsx
 *
 * Deep-link target for the Home Screen widget's "+" button
 * (nutrition://quick-add). Sends you straight to the add-food screen for
 * whichever meal fits the current time of day.
 */

import { Redirect } from 'expo-router';

import type { MealType } from '@/types';

function mealForNow(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snacks';
}

export default function QuickAdd() {
  return <Redirect href={{ pathname: '/meal/[mealType]', params: { mealType: mealForNow() } }} />;
}
