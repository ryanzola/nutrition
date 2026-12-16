/**
 * useSearch — debounced search over the user's own foods: favorites and the
 * recents list first, then every food ever logged (so a food that has dropped
 * off the recents list can still be found by name). Foods the user has
 * deleted are left out of that history.
 */

import { useState, useEffect, useRef, useCallback } from 'react';

import {
  foodKey,
  getHiddenFoodKeys,
  getLoggedFoodHistory,
  hideFood,
} from '@/services/firestore';
import type { SearchResult, FoodEntry, FavoriteFood, RecentFood } from '@/types';

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;
/** How long the logged-food history is reused before it is read again. */
const HISTORY_TTL_MS = 10 * 60 * 1000;

// The full history is one read of every day document, so it is loaded on the
// first search and shared by later ones. Foods logged since are in recents.
interface History {
  foods: FoodEntry[];
  /** `foodKey`s of deleted foods, which the history must not offer. */
  hidden: Set<string>;
}
let historyCache: { uid: string; at: number; foods: Promise<History> } | null = null;

function loadHistory(uid: string): Promise<History> {
  const now = Date.now();
  if (!historyCache || historyCache.uid !== uid || now - historyCache.at > HISTORY_TTL_MS) {
    const foods = Promise.all([getLoggedFoodHistory(uid), getHiddenFoodKeys(uid)]).then(
      ([logged, hidden]) => ({ foods: logged, hidden }),
    );
    const cache = { uid, at: now, foods };
    historyCache = cache;
    // Don't keep a failed read around
    foods.catch(() => {
      if (historyCache === cache) historyCache = null;
    });
  }
  return historyCache.foods;
}

interface SearchSection {
  title: string;
  data: SearchResult[];
}

interface UseSearchReturn {
  sections: SearchSection[];
  isLoading: boolean;
  error: string | null;
  hasResults: boolean;
  /** Deletes a food from search: its logged days are kept, but it is no longer offered. */
  hideFromSearch: (name: string) => Promise<void>;
}

export function useSearch(
  uid: string | null,
  query: string,
  favorites: FavoriteFood[],
  recentFoods: RecentFood[],
): UseSearchReturn {
  const [sections, setSections] = useState<SearchSection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef(0); // incremented to cancel stale results
  // Bumped when a food is deleted, so the results on screen are rebuilt
  const [revision, setRevision] = useState(0);

  const hideFromSearch = useCallback(
    async (name: string) => {
      if (!uid) return;
      // Update the copy in memory first so the food goes at once
      const cached = historyCache?.uid === uid ? await historyCache.foods.catch(() => null) : null;
      cached?.hidden.add(foodKey(name));
      setRevision((r) => r + 1);
      await hideFood(uid, name);
    },
    [uid],
  );

  useEffect(() => {
    // Clear previous timer
    if (timerRef.current) clearTimeout(timerRef.current);

    const trimmed = query.trim();

    // Reset if query too short
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setSections([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);

    timerRef.current = setTimeout(async () => {
      const requestId = ++abortRef.current;

      try {
        const { current, older } = await searchLocal(uid, trimmed, favorites, recentFoods);

        // Bail if a newer request has started
        if (requestId !== abortRef.current) return;

        const newSections: SearchSection[] = [];
        if (current.length > 0) {
          newSections.push({ title: 'Your Foods', data: current });
        }
        if (older.length > 0) {
          newSections.push({ title: 'From Your History', data: older });
        }

        setSections(newSections);
        setError(null);
      } catch (err) {
        if (requestId !== abortRef.current) return;
        setError('Search failed. Please try again.');
        setSections([]);
      } finally {
        if (requestId === abortRef.current) {
          setIsLoading(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [uid, query, favorites, recentFoods, revision]);

  return {
    sections,
    isLoading,
    error,
    hasResults: sections.some((s) => s.data.length > 0),
    hideFromSearch,
  };
}

// ── Local search helper ──────────────────────────────────────────────────────

async function searchLocal(
  uid: string | null,
  query: string,
  favorites: FavoriteFood[],
  recentFoods: RecentFood[],
): Promise<{ current: SearchResult[]; older: SearchResult[] }> {
  const lowerQ = query.toLowerCase();
  const seen = new Set<string>();

  /** Matching items not already listed, in the order given. */
  const matches = <T extends { name: string }>(
    items: T[],
    toResult: (item: T) => SearchResult,
  ): SearchResult[] => {
    const out: SearchResult[] = [];
    for (const item of items) {
      const key = foodKey(item.name);
      if (item.name.toLowerCase().includes(lowerQ) && !seen.has(key)) {
        seen.add(key);
        out.push(toResult(item));
      }
    }
    return out;
  };

  // Favorites and the recents list are already in memory
  const current = [...matches(favorites, favToResult), ...matches(recentFoods, entryToResult)];

  // Everything else ever logged
  let older: SearchResult[] = [];
  if (uid) {
    try {
      const { foods, hidden } = await loadHistory(uid);
      older = matches(
        foods.filter((f) => !hidden.has(foodKey(f.name))),
        entryToResult,
      );
    } catch {
      // Silently fail — the history search is best-effort
    }
  }

  return { current, older };
}

function favToResult(fav: FavoriteFood): SearchResult {
  return {
    name: fav.name,
    servingAmount: fav.servingAmount,
    servingUnit: fav.servingUnit,
    calories: fav.calories,
    carbs: fav.carbs,
    fat: fav.fat,
    protein: fav.protein,
    sodium: fav.sodium,
    sugar: fav.sugar,
    source: 'local',
  };
}

function entryToResult(entry: FoodEntry | RecentFood): SearchResult {
  return {
    name: entry.name,
    servingAmount: entry.servingAmount,
    servingUnit: entry.servingUnit,
    calories: entry.calories,
    carbs: entry.carbs,
    fat: entry.fat,
    protein: entry.protein,
    sodium: entry.sodium,
    sugar: entry.sugar,
    source: 'local',
  };
}
