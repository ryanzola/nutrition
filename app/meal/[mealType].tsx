/**
 * Meal food screen — add food to a specific meal.
 *
 * Route: /meal/[mealType]
 * Matches reference screenshot 5 (dark mode).
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '@/context/AppContext';
import { useDay } from '@/hooks/useDay';
import { useRecipes } from '@/hooks/useRecipes';
import { useFavorites } from '@/hooks/useFavorites';
import { useSearch } from '@/hooks/useSearch';
import { useRecentFoods } from '@/hooks/useRecentFoods';
import { addRecentFood } from '@/services/firestore';
import { theme } from '@/constants/theme';
import type { MealType, FoodEntry, FavoriteFood, Recipe, RecentFood, SearchResult } from '@/types';

import QuickAddModal from '@/components/QuickAddModal';
import RecipeDetailModal from '@/components/RecipeDetailModal';
import AddedFoodSheet, { ADDED_FOOD_BAR_HEIGHT, type QueuedFood } from '@/components/AddedFoodSheet';

type NewEntry = Omit<FoodEntry, 'id' | 'createdAt'>;

/** Strip a favorite / recent / search result down to a loggable entry. */
function toEntry(
  item: Pick<FoodEntry, 'name' | 'calories' | 'carbs' | 'fat' | 'protein' | 'sodium' | 'sugar'> &
    Partial<Pick<FoodEntry, 'servingAmount' | 'servingUnit' | 'servings'>>,
): NewEntry {
  return {
    name: item.name,
    servingAmount: item.servingAmount,
    servingUnit: item.servingUnit,
    servings: item.servings ?? 1,
    calories: item.calories,
    carbs: item.carbs,
    fat: item.fat,
    protein: item.protein,
    sodium: item.sodium,
    sugar: item.sugar,
  };
}

function recipeToEntry(recipe: Recipe): NewEntry {
  return {
    name: recipe.name,
    calories: recipe.totals.calories,
    carbs: recipe.totals.carbs,
    fat: recipe.totals.fat,
    protein: recipe.totals.protein,
    sodium: recipe.totals.sodium,
    sugar: recipe.totals.sugar,
    recipeId: recipe.id,
  };
}

export default function MealScreen() {
  const { mealType: mealTypeParam } = useLocalSearchParams<{ mealType: string }>();
  const mealType = (mealTypeParam ?? 'breakfast') as MealType;
  const mealLabel = mealType.charAt(0).toUpperCase() + mealType.slice(1);

  const { uid, selectedDate } = useApp();
  const { dayData, addEntry, addEntries } = useDay(uid, selectedDate);
  const { recipes, archiveRecipe } = useRecipes(uid);
  const { favorites, isFavorited, toggleFavorite, markFavoriteUsed } = useFavorites(uid);
  const { recentFoods } = useRecentFoods(uid);

  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [selectedFavorite, setSelectedFavorite] = useState<FavoriteFood | null>(null);
  const [selectedSearchResult, setSelectedSearchResult] = useState<SearchResult | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [activeTab, setActiveTab] = useState<'recent' | 'favorites' | 'recipes'>('recent');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Batch queue ("Added Food" tray) ────────────────────────────────────
  const [queue, setQueue] = useState<QueuedFood[]>([]);
  const [logging, setLogging] = useState(false);
  const isQueued = useCallback((key: string) => queue.some((q) => q.key === key), [queue]);

  /** Tap + on a row: add it to the tray, or take it back out if it's already there. */
  const toggleQueued = useCallback((key: string, entry: NewEntry) => {
    Haptics.selectionAsync().catch(() => {});
    setQueue((prev) =>
      prev.some((q) => q.key === key)
        ? prev.filter((q) => q.key !== key)
        : [...prev, { key, entry }],
    );
  }, []);

  const removeQueued = useCallback((key: string) => {
    setQueue((prev) => prev.filter((q) => q.key !== key));
  }, []);

  const changeQueuedServings = useCallback((key: string, servings: number) => {
    setQueue((prev) =>
      prev.map((q) => (q.key === key ? { ...q, entry: { ...q.entry, servings } } : q)),
    );
  }, []);

  // Ask before leaving with foods still in the tray (back arrow or swipe back)
  const navigation = useNavigation();
  const skipDiscardPrompt = useRef(false);
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (queue.length === 0 || skipDiscardPrompt.current) return;
      e.preventDefault();
      Alert.alert(
        'Discard added foods?',
        `You have ${queue.length} food${queue.length === 1 ? '' : 's'} that haven't been logged yet.`,
        [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => navigation.dispatch(e.data.action),
          },
        ],
      );
    });
  }, [navigation, queue.length]);

  const handleLogQueue = useCallback(async () => {
    if (queue.length === 0 || logging) return;
    setLogging(true);
    try {
      const entries = queue.map((q) => q.entry);
      await addEntries(mealType, entries);
      if (uid) {
        for (const entry of entries) addRecentFood(uid, entry).catch(() => {});
      }
      entries.forEach((entry) => markFavoriteUsed(entry.name));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      skipDiscardPrompt.current = true;
      setQueue([]);
      router.back();
    } catch {
      Alert.alert('Could not log foods', 'Please try again.');
    } finally {
      setLogging(false);
    }
  }, [queue, logging, addEntries, mealType, uid, markFavoriteUsed]);

  // Debounced search over the user's own foods
  const { sections, isLoading: isSearching, hasResults } = useSearch(
    uid,
    searchQuery,
    favorites,
  );
  const isSearchActive = searchQuery.trim().length >= 2 && activeTab === 'recent';



  // ── Handlers ───────────────────────────────────────────────────────────
  const handleQuickAdd = useCallback(
    async (entry: Omit<FoodEntry, 'id' | 'createdAt'>) => {
      // While building a batch, the detail modal adds to the tray instead of logging
      if (queue.length > 0) {
        setQueue((prev) => [
          ...prev.filter((q) => q.key !== `item:${entry.name}`),
          { key: `item:${entry.name}`, entry },
        ]);
        setQuickAddVisible(false);
        setSelectedFavorite(null);
        setSelectedSearchResult(null);
        return;
      }
      await addEntry(mealType, entry);
      if (uid) addRecentFood(uid, entry).catch(() => {});
      markFavoriteUsed(entry.name);
      setQuickAddVisible(false);
      setSelectedFavorite(null);
      router.back();
    },
    [addEntry, mealType, uid, markFavoriteUsed, queue.length],
  );

  const handleAddRecipeToMeal = useCallback(
    async (recipe: Recipe) => {
      const recipeEntry = recipeToEntry(recipe);
      if (queue.length > 0) {
        setQueue((prev) =>
          prev.some((q) => q.key === `recipe:${recipe.id}`)
            ? prev
            : [...prev, { key: `recipe:${recipe.id}`, entry: recipeEntry }],
        );
        return;
      }
      await addEntry(mealType, recipeEntry);
      if (uid) addRecentFood(uid, recipeEntry).catch(() => {});
      markFavoriteUsed(recipeEntry.name);
      router.back();
    },
    [addEntry, mealType, uid, markFavoriteUsed, queue.length],
  );

  const handleReAddEntry = useCallback(
    (entry: RecentFood | FoodEntry) => {
      // Open QuickAddModal pre-filled so user can adjust servings
      setSelectedFavorite({
        id: 'id' in entry ? entry.id : '',
        name: entry.name,
        servingAmount: entry.servingAmount,
        servingUnit: entry.servingUnit,
        servings: entry.servings,
        calories: entry.calories,
        carbs: entry.carbs,
        fat: entry.fat,
        protein: entry.protein,
        sodium: entry.sodium,
        sugar: entry.sugar,
        createdAt: 'createdAt' in entry ? entry.createdAt : Date.now(),
      });
      setSelectedSearchResult(null);
      setQuickAddVisible(true);
    },
    [],
  );

  const handleAddFavoriteToMeal = useCallback(
    (favorite: FavoriteFood) => {
      // Open QuickAddModal pre-filled so user can adjust servings.
      // Favorites always start at 1 serving; recents keep their last-used amount.
      setSelectedFavorite({ ...favorite, servings: undefined });
      setSelectedSearchResult(null);
      setQuickAddVisible(true);
    },
    [],
  );

  const handleAddSearchResult = useCallback(
    (result: SearchResult) => {
      setSelectedSearchResult(result);
      setSelectedFavorite(null);
      setQuickAddVisible(true);
    },
    [],
  );

  // Filter items by search query
  const filterBySearch = useCallback(
    <T extends { name: string }>(items: T[]): T[] => {
      if (!searchQuery.trim()) return items;
      const q = searchQuery.toLowerCase();
      return items.filter((item) => item.name.toLowerCase().includes(q));
    },
    [searchQuery],
  );

  const filteredRecent = filterBySearch(recentFoods);
  const filteredFavorites = filterBySearch(favorites);
  const filteredRecipes = filterBySearch(recipes);

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>{mealLabel}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Search bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={theme.colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search for a food"
          placeholderTextColor={theme.colors.textTertiary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
        />
      </View>

      {/* Action buttons */}
      <View style={styles.actionRow}>
        {/* Scan With AI — disabled */}
        <View style={[styles.actionButton, styles.actionDisabled]}>
          <Ionicons name="camera-outline" size={22} color={theme.colors.textTertiary} />
          <Text style={[styles.actionLabel, { color: theme.colors.textTertiary }]}>
            Scan With AI
          </Text>
        </View>

        {/* Quick Add */}
        <Pressable
          style={styles.actionButton}
          onPress={() => setQuickAddVisible(true)}
        >
          <Ionicons name="flash-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.actionLabel}>Quick Add</Text>
        </Pressable>

        {/* Create Recipe */}
        <Pressable
          style={styles.actionButton}
          onPress={() => router.push('/recipe/create')}
        >
          <Ionicons name="restaurant-outline" size={22} color={theme.colors.accent} />
          <Text style={styles.actionLabel}>Create Recipe</Text>
        </Pressable>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <Pressable
          style={[styles.tab, activeTab === 'recent' && styles.tabActive]}
          onPress={() => setActiveTab('recent')}
        >
          <Text
            style={[styles.tabText, activeTab === 'recent' && styles.tabTextActive]}
          >
            Recent
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === 'favorites' && styles.tabActive]}
          onPress={() => setActiveTab('favorites')}
        >
          <Text
            style={[styles.tabText, activeTab === 'favorites' && styles.tabTextActive]}
          >
            Favorites
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, activeTab === 'recipes' && styles.tabActive]}
          onPress={() => setActiveTab('recipes')}
        >
          <Text
            style={[styles.tabText, activeTab === 'recipes' && styles.tabTextActive]}
          >
            Recipes
          </Text>
        </Pressable>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={[
          styles.contentInner,
          queue.length > 0 && { paddingBottom: ADDED_FOOD_BAR_HEIGHT + theme.spacing.huge },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isSearchActive ? (
          /* ── Search Results ─────────────────────────────────── */
          isSearching ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="large" color={theme.colors.accent} />
              <Text style={styles.emptySubtext}>Searching...</Text>
            </View>
          ) : !hasResults ? (
            <View style={styles.emptyState}>
              <Ionicons
                name="search-outline"
                size={48}
                color={theme.colors.textTertiary}
              />
              <Text style={styles.emptyText}>No results found</Text>
              <Text style={styles.emptySubtext}>
                Try a different search term or add it manually
              </Text>
            </View>
          ) : (
            sections.map((section) => (
              <View key={section.title}>
                <Text style={styles.sectionHeader}>{section.title}</Text>
                {section.data.map((result, idx) => (
                  <Pressable
                    key={`${result.source}-${result.name}-${idx}`}
                    style={styles.foodRow}
                    onPress={() => handleAddSearchResult(result)}
                  >
                    <View style={styles.foodRowLeft}>
                      <Text style={styles.foodName} numberOfLines={1}>
                        {result.name}
                      </Text>
                      <Text style={styles.foodMeta}>
                        {result.calories} Cal · {result.protein}g P · {result.carbs}g C ·{' '}
                        {result.fat}g F
                        {result.brand ? ` · ${result.brand}` : ''}
                      </Text>
                    </View>
                    <QueueButton
                      queued={isQueued(`item:${result.name}`)}
                      onPress={() => toggleQueued(`item:${result.name}`, toEntry(result))}
                    />
                  </Pressable>
                ))}
              </View>
            ))
          )
        ) : activeTab === 'recent' ? (
          filteredRecent.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons
                name="time-outline"
                size={48}
                color={theme.colors.textTertiary}
              />
              <Text style={styles.emptyText}>No recent foods</Text>
              <Text style={styles.emptySubtext}>
                Foods you log will appear here for quick re-adding
              </Text>
            </View>
          ) : (
            filteredRecent.map((entry) => (
              <Pressable
                key={entry.id}
                style={styles.foodRow}
                onPress={() => handleReAddEntry(entry)}
              >
                <View style={styles.foodRowLeft}>
                  <Text style={styles.foodName}>{entry.name}</Text>
                  <Text style={styles.foodMeta}>
                    {entry.calories} Cal · {entry.protein}g P · {entry.carbs}g C ·{' '}
                    {entry.fat}g F
                  </Text>
                </View>
                <QueueButton
                  queued={isQueued(`item:${entry.name}`)}
                  onPress={() => toggleQueued(`item:${entry.name}`, toEntry(entry))}
                />
              </Pressable>
            ))
          )
        ) : activeTab === 'favorites' ? (
          filteredFavorites.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons
                name="heart-outline"
                size={48}
                color={theme.colors.textTertiary}
              />
              <Text style={styles.emptyText}>No favorites yet</Text>
              <Text style={styles.emptySubtext}>
                Long-press a food entry or tap the heart icon to save favorites
              </Text>
            </View>
          ) : (
            filteredFavorites.map((fav) => (
              <Pressable
                key={fav.id}
                style={styles.foodRow}
                onPress={() => handleAddFavoriteToMeal(fav)}
              >
                <View style={styles.foodRowLeft}>
                  <Text style={styles.foodName}>{fav.name}</Text>
                  <Text style={styles.foodMeta}>
                    {fav.calories} Cal · {fav.protein}g P · {fav.carbs}g C ·{' '}
                    {fav.fat}g F
                  </Text>
                </View>
                <QueueButton
                  queued={isQueued(`item:${fav.name}`)}
                  // Favorites always start at 1 serving
                  onPress={() =>
                    toggleQueued(`item:${fav.name}`, toEntry({ ...fav, servings: undefined }))
                  }
                />
              </Pressable>
            ))
          )
        ) : filteredRecipes.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons
              name="book-outline"
              size={48}
              color={theme.colors.textTertiary}
            />
            <Text style={styles.emptyText}>No recipes yet</Text>
            <Text style={styles.emptySubtext}>
              Create compound foods to log multiple items at once
            </Text>
            <Pressable
              style={styles.createButton}
              onPress={() => router.push('/recipe/create')}
            >
              <Text style={styles.createButtonText}>Create Recipe</Text>
            </Pressable>
          </View>
        ) : (
          filteredRecipes.map((recipe) => (
            <Pressable
              key={recipe.id}
              style={styles.foodRow}
              onPress={() => setSelectedRecipe(recipe)}
            >
              <View style={styles.foodRowLeft}>
                <Text style={styles.foodName}>{recipe.name}</Text>
                <Text style={styles.foodMeta}>
                  {recipe.totals.calories} Cal · {recipe.entries.length} ingredient
                  {recipe.entries.length !== 1 ? 's' : ''}
                </Text>
              </View>
              <QueueButton
                queued={isQueued(`recipe:${recipe.id}`)}
                onPress={() => toggleQueued(`recipe:${recipe.id}`, recipeToEntry(recipe))}
              />
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* Quick Add Modal */}
      <QuickAddModal
        visible={quickAddVisible}
        onClose={() => {
          setQuickAddVisible(false);
          setSelectedFavorite(null);
          setSelectedSearchResult(null);
        }}
        onAdd={handleQuickAdd}
        initialValues={selectedFavorite ?? selectedSearchResult ?? undefined}
        isFavorited={
          selectedFavorite
            ? isFavorited(selectedFavorite.name)
            : selectedSearchResult
              ? isFavorited(selectedSearchResult.name)
              : false
        }
        onToggleFavorite={
          selectedFavorite
            ? () => toggleFavorite({
                name: selectedFavorite.name,
                servingAmount: selectedFavorite.servingAmount,
                servingUnit: selectedFavorite.servingUnit,
                calories: selectedFavorite.calories,
                carbs: selectedFavorite.carbs,
                fat: selectedFavorite.fat,
                protein: selectedFavorite.protein,
                sodium: selectedFavorite.sodium,
                sugar: selectedFavorite.sugar,
              })
            : selectedSearchResult
              ? () => toggleFavorite({
                  name: selectedSearchResult.name,
                  servingAmount: selectedSearchResult.servingAmount,
                  servingUnit: selectedSearchResult.servingUnit,
                  calories: selectedSearchResult.calories,
                  carbs: selectedSearchResult.carbs,
                  fat: selectedSearchResult.fat,
                  protein: selectedSearchResult.protein,
                  sodium: selectedSearchResult.sodium,
                  sugar: selectedSearchResult.sugar,
                })
              : undefined
        }
      />

      {/* Recipe Detail Modal */}
      <RecipeDetailModal
        visible={!!selectedRecipe}
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
        onAddToMeal={(recipe) => {
          handleAddRecipeToMeal(recipe);
          setSelectedRecipe(null);
        }}
        onDelete={archiveRecipe}
      />

      {/* Batch tray */}
      <AddedFoodSheet
        items={queue}
        onChangeServings={changeQueuedServings}
        onRemove={removeQueued}
        onLog={handleLogQueue}
        logging={logging}
      />
    </SafeAreaView>
  );
}

// ── Queue button ─────────────────────────────────────────────────────────────

/** Round + button on a food row; shows a check once the food is in the tray. */
function QueueButton({ queued, onPress }: { queued: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={[styles.queueButton, queued && styles.queueButtonActive]}
      accessibilityLabel={queued ? 'Remove from added food' : 'Add to added food'}
    >
      <Ionicons
        name={queued ? 'checkmark' : 'add'}
        size={20}
        color={queued ? theme.colors.background : theme.colors.accent}
      />
    </Pressable>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  headerTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    paddingVertical: theme.spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  actionButton: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  actionDisabled: {
    opacity: 0.4,
  },
  actionLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  comingSoonBadge: {
    backgroundColor: theme.colors.border,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    marginTop: 2,
  },
  comingSoonText: {
    fontSize: 9,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase',
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    borderRadius: theme.borderRadius.sm,
  },
  tabActive: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  tabText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textTertiary,
  },
  tabTextActive: {
    color: theme.colors.textPrimary,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.huge,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: theme.spacing.huge,
    gap: theme.spacing.sm,
  },
  emptyText: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textTertiary,
    textAlign: 'center',
    maxWidth: 240,
  },
  createButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.xxl,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  createButtonText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.background,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  foodRowLeft: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  foodName: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  foodMeta: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  queueButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  sectionHeader: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
});
