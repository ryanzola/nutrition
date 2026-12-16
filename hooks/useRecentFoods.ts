/**
 * hooks/useRecentFoods.ts
 *
 * Real-time subscription to the user's recent foods collection in Firestore.
 * Returns the last 200 unique foods ordered by most recently used.
 */

import { useCallback, useEffect, useState } from 'react';

import type { RecentFood } from '@/types';
import { deleteRecentFood, subscribeToRecentFoods, updateRecentFood } from '@/services/firestore';

interface UseRecentFoodsResult {
  /** The list of recent foods, ordered by lastUsed descending. */
  recentFoods: RecentFood[];
  /** True while waiting for the initial snapshot. */
  loading: boolean;
  /** Remove a food from the recents list. */
  removeRecentFood: (id: string) => Promise<void>;
  /** Save edits to a recent food. */
  editRecentFood: (
    previous: RecentFood,
    changes: Omit<RecentFood, 'id' | 'lastUsed'>,
  ) => Promise<void>;
}

/**
 * Subscribes to `users/{uid}/recentFoods` in Firestore.
 *
 * Returns an empty array when the user is signed out.
 * Re-subscribes whenever `uid` changes.
 */
export function useRecentFoods(uid: string | null): UseRecentFoodsResult {
  const [recentFoods, setRecentFoods] = useState<RecentFood[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setRecentFoods([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = subscribeToRecentFoods(uid, (foods) => {
      setRecentFoods(foods);
      setLoading(false);
    });

    return unsubscribe;
  }, [uid]);

  const removeRecentFood = useCallback(
    async (id: string): Promise<void> => {
      if (!uid) return;
      await deleteRecentFood(uid, id);
    },
    [uid],
  );

  const editRecentFood = useCallback(
    async (previous: RecentFood, changes: Omit<RecentFood, 'id' | 'lastUsed'>): Promise<void> => {
      if (!uid) return;
      await updateRecentFood(uid, previous, changes);
    },
    [uid],
  );

  return { recentFoods, loading, removeRecentFood, editRecentFood };
}
