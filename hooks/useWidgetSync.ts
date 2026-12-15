/**
 * hooks/useWidgetSync.ts
 *
 * Keeps the Home Screen macro widget in step with today's totals.
 *
 * Subscribes to today's day document (independently of whichever date the
 * Tracker is showing) and pushes a two-entry timeline to the widget: the
 * current totals now, and a zeroed entry at the next midnight so the widget
 * rolls over to the new day without the app being opened.
 */

import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { getDateString, useApp } from '@/context/AppContext';
import { subscribeToDay } from '@/services/firestore';
import type { NutritionTotals } from '@/types';
import MacroWidget, { type MacroWidgetProps } from '@/widgets/MacroWidget';

function nextMidnight(): Date {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d;
}

export function useWidgetSync() {
  const { uid, settings, settingsLoading } = useApp();
  const [today, setToday] = useState(() => getDateString());
  const [totals, setTotals] = useState<NutritionTotals | null | undefined>(undefined);

  // Keep `today` current: re-check when the app returns to the foreground and
  // when midnight passes while it is open.
  useEffect(() => {
    const refresh = () => setToday(getDateString());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const timer = setTimeout(refresh, nextMidnight().getTime() - Date.now() + 1000);
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [today]);

  useEffect(() => {
    if (!uid) return;
    setTotals(undefined);
    return subscribeToDay(uid, today, (doc) => setTotals(doc?.totals ?? null));
  }, [uid, today]);

  useEffect(() => {
    // Wait for both real settings and the first day snapshot so the widget is
    // never overwritten with placeholder goals or a transient zero.
    if (Platform.OS !== 'ios' || !uid || settingsLoading || totals === undefined) return;

    const goals = {
      calorieGoal: settings.calorieGoal,
      carbsGoal: settings.carbsGoal,
      fatGoal: settings.fatGoal,
      proteinGoal: settings.proteinGoal,
    };
    const now: MacroWidgetProps = {
      ...goals,
      calories: totals?.calories ?? 0,
      carbs: totals?.carbs ?? 0,
      fat: totals?.fat ?? 0,
      protein: totals?.protein ?? 0,
    };
    const tomorrow: MacroWidgetProps = { ...goals, calories: 0, carbs: 0, fat: 0, protein: 0 };

    try {
      MacroWidget.updateTimeline([
        { date: new Date(), props: now },
        { date: nextMidnight(), props: tomorrow },
      ]);
    } catch (e) {
      console.warn('Widget update failed', e);
    }
  }, [uid, totals, settingsLoading, settings.calorieGoal, settings.carbsGoal, settings.fatGoal, settings.proteinGoal]);
}
