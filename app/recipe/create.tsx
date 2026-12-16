/**
 * Create Recipe screen.
 *
 * Route: /recipe/create (new recipe) or /recipe/create?id=… (edit a saved one)
 * Build a compound food from individual ingredients. Each ingredient keeps
 * its per-serving macros plus a `servings` amount (e.g. 0.9 servings of oats);
 * tap an ingredient to change its amount.
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  ActionSheetIOS,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '@/context/AppContext';
import { useRecipes } from '@/hooks/useRecipes';
import { useFavorites } from '@/hooks/useFavorites';
import { theme } from '@/constants/theme';
import type { FoodEntry, FavoriteFood, NutritionTotals } from '@/types';

import QuickAddModal from '@/components/QuickAddModal';

type Ingredient = Omit<FoodEntry, 'id' | 'createdAt'>;

/** Which ingredient the amount editor is open for: a new one, or an existing row. */
type Editor =
  | { mode: 'create' }
  | { mode: 'add'; values: Ingredient }
  | { mode: 'edit'; index: number; values: Ingredient };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** "0.9 × 40 g", "40 g", or "1.5 servings" when the serving size isn't known. */
function amountLabel(item: Ingredient): string {
  const servings = item.servings ?? 1;
  if (item.servingAmount != null && item.servingUnit) {
    const size = `${item.servingAmount} ${item.servingUnit}`;
    return servings === 1 ? size : `${servings} × ${size}`;
  }
  return `${servings} serving${servings === 1 ? '' : 's'}`;
}

export default function CreateRecipeScreen() {
  const { uid } = useApp();
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!editId;
  const { recipes, createRecipe, updateRecipe } = useRecipes(uid);
  const { favorites } = useFavorites(uid);

  const [name, setName] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  // `editor` outlives `editorOpen` so the modal keeps its layout while it slides away.
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const openEditor = useCallback((next: Editor) => {
    setEditor(next);
    setEditorOpen(true);
  }, []);
  const [favPickerVisible, setFavPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  // When editing, fill the form once from the saved recipe
  const loaded = useRef(false);
  useEffect(() => {
    if (!editId || loaded.current) return;
    const recipe = recipes.find((r) => r.id === editId);
    if (!recipe) return;
    loaded.current = true;
    setName(recipe.name);
    setIngredients(recipe.entries.map(({ id: _id, createdAt: _createdAt, ...item }) => item));
  }, [editId, recipes]);

  // ── Computed totals ────────────────────────────────────────────────────
  const totals: NutritionTotals = useMemo(() => {
    const sum = ingredients.reduce(
      (acc, item) => {
        const s = item.servings ?? 1;
        return {
          calories: acc.calories + item.calories * s,
          carbs: acc.carbs + item.carbs * s,
          fat: acc.fat + item.fat * s,
          protein: acc.protein + item.protein * s,
          sodium: acc.sodium + item.sodium * s,
          sugar: acc.sugar + item.sugar * s,
        };
      },
      { calories: 0, carbs: 0, fat: 0, protein: 0, sodium: 0, sugar: 0 },
    );
    return {
      calories: Math.round(sum.calories),
      carbs: round1(sum.carbs),
      fat: round1(sum.fat),
      protein: round1(sum.protein),
      sodium: Math.round(sum.sodium),
      sugar: round1(sum.sugar),
    };
  }, [ingredients]);

  // ── Handlers ───────────────────────────────────────────────────────────
  /** Save the amount editor's result: replace the edited row, or append a new one. */
  const handleEditorSubmit = useCallback(
    (entry: Ingredient) => {
      setIngredients((prev) =>
        editor?.mode === 'edit'
          ? prev.map((item, i) => (i === editor.index ? entry : item))
          : [...prev, entry],
      );
      setEditorOpen(false);
    },
    [editor],
  );

  /** Picking a favorite opens the amount editor so its servings can be set. */
  const handlePickFavorite = useCallback((fav: FavoriteFood) => {
    setFavPickerVisible(false);
    openEditor({
      mode: 'add',
      values: {
        name: fav.name,
        servingAmount: fav.servingAmount,
        servingUnit: fav.servingUnit,
        servings: 1,
        calories: fav.calories,
        carbs: fav.carbs,
        fat: fav.fat,
        protein: fav.protein,
        sodium: fav.sodium,
        sugar: fav.sugar,
      },
    });
  }, [openEditor]);

  const handleAddPress = useCallback(() => {
    if (favorites.length === 0) {
      // No favorites — go straight to quick add
      openEditor({ mode: 'create' });
      return;
    }

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['From Favorites', 'New Ingredient', 'Cancel'],
          cancelButtonIndex: 2,
        },
        (idx) => {
          if (idx === 0) setFavPickerVisible(true);
          else if (idx === 1) openEditor({ mode: 'create' });
        },
      );
    } else {
      Alert.alert('Add Ingredient', 'Choose a source', [
        { text: 'From Favorites', onPress: () => setFavPickerVisible(true) },
        { text: 'New Ingredient', onPress: () => openEditor({ mode: 'create' }) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  }, [favorites.length, openEditor]);

  const handleRemoveIngredient = useCallback((index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      Alert.alert('Missing Name', 'Please give your recipe a name.');
      return;
    }
    if (ingredients.length === 0) {
      Alert.alert('No Ingredients', 'Add at least one ingredient to your recipe.');
      return;
    }

    setSaving(true);
    try {
      // Build FoodEntry array with temporary IDs for storage
      const entries: FoodEntry[] = ingredients.map((item, idx) => ({
        ...item,
        id: `ingredient-${idx}-${Date.now()}`,
        createdAt: Date.now(),
      }));

      const recipe = { name: name.trim(), entries, totals };
      if (editId) await updateRecipe(editId, recipe);
      else await createRecipe(recipe);
      router.back();
    } catch (err) {
      Alert.alert('Error', 'Failed to save recipe. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [name, ingredients, totals, createRecipe, updateRecipe, editId]);

  const canSave = name.trim().length > 0 && ingredients.length > 0 && !saving;

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{isEditing ? 'Edit Recipe' : 'Create Recipe'}</Text>
        <Pressable onPress={handleSave} disabled={!canSave} hitSlop={12}>
          <Text
            style={[styles.saveText, !canSave && { opacity: 0.4 }]}
          >
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
      >
        {/* Recipe name */}
        <View style={styles.nameCard}>
          <Text style={styles.label}>Recipe Name</Text>
          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="E.g. Protein Shake"
            placeholderTextColor={theme.colors.textTertiary}
          />
        </View>

        {/* Ingredients */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Ingredients ({ingredients.length})
            </Text>
            <Pressable
              style={styles.addButton}
              onPress={handleAddPress}
            >
              <Ionicons name="add" size={18} color={theme.colors.background} />
              <Text style={styles.addButtonText}>Add</Text>
            </Pressable>
          </View>

          {ingredients.length === 0 ? (
            <View style={styles.emptyIngredients}>
              <Text style={styles.emptyText}>
                Tap "Add" to add ingredients to your recipe
              </Text>
            </View>
          ) : (
            ingredients.map((item, index) => (
              <Pressable
                key={index}
                style={styles.ingredientRow}
                onPress={() => openEditor({ mode: 'edit', index, values: item })}
              >
                <View style={styles.ingredientInfo}>
                  <Text style={styles.ingredientName}>{item.name}</Text>
                  <Text style={styles.ingredientMeta}>
                    {amountLabel(item)} · {Math.round(item.calories * (item.servings ?? 1))} Cal
                  </Text>
                </View>
                <View style={styles.amountPill}>
                  <Text style={styles.amountPillText}>{item.servings ?? 1}×</Text>
                </View>
                <Pressable
                  onPress={() => handleRemoveIngredient(index)}
                  hitSlop={12}
                >
                  <Ionicons
                    name="close-circle"
                    size={22}
                    color={theme.colors.danger}
                  />
                </Pressable>
              </Pressable>
            ))
          )}
        </View>

        {/* Totals */}
        {ingredients.length > 0 && (
          <View style={styles.totalsCard}>
            <Text style={styles.totalsTitle}>Nutrition Totals</Text>
            <View style={styles.totalsGrid}>
              <TotalItem label="Calories" value={`${totals.calories}`} unit="Cal" />
              <TotalItem label="Carbs" value={`${totals.carbs}`} unit="g" />
              <TotalItem label="Fat" value={`${totals.fat}`} unit="g" />
              <TotalItem label="Protein" value={`${totals.protein}`} unit="g" />
              <TotalItem label="Sodium" value={`${totals.sodium}`} unit="mg" />
              <TotalItem label="Sugar" value={`${totals.sugar}`} unit="g" />
            </View>
          </View>
        )}
      </ScrollView>

      {/* New ingredient form, or the amount editor for a favorite / existing row */}
      <QuickAddModal
        visible={editorOpen}
        onClose={() => setEditorOpen(false)}
        onAdd={handleEditorSubmit}
        initialValues={editor && editor.mode !== 'create' ? editor.values : undefined}
        submitLabel={editor?.mode === 'edit' ? 'Update' : 'Add'}
      />

      {/* Favorites Picker Modal */}
      {favPickerVisible && (
        <View style={styles.favOverlay}>
          <SafeAreaView style={styles.favContainer} edges={['top', 'left', 'right']}>
            <View style={styles.favHeader}>
              <Pressable onPress={() => setFavPickerVisible(false)} hitSlop={8}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Text style={styles.headerTitle}>Pick a Favorite</Text>
              <View style={{ width: 50 }} />
            </View>
            <ScrollView
              style={styles.content}
              contentContainerStyle={styles.contentInner}
            >
              {favorites.map((fav) => (
                <Pressable
                  key={fav.id}
                  style={styles.ingredientRow}
                  onPress={() => handlePickFavorite(fav)}
                >
                  <View style={styles.ingredientInfo}>
                    <Text style={styles.ingredientName}>{fav.name}</Text>
                    <Text style={styles.ingredientMeta}>
                      {fav.calories} Cal · {fav.protein}g P · {fav.carbs}g C · {fav.fat}g F
                    </Text>
                  </View>
                  <Ionicons
                    name="add-circle-outline"
                    size={24}
                    color={theme.colors.accent}
                  />
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      )}
    </SafeAreaView>
  );
}

// ── Small helper component ───────────────────────────────────────────────────
function TotalItem({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <View style={styles.totalItem}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={styles.totalValue}>
        {value} <Text style={styles.totalUnit}>{unit}</Text>
      </Text>
    </View>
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
  cancelText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  headerTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  saveText: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.accent,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.huge,
  },
  nameCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  label: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.sm,
  },
  nameInput: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
    paddingVertical: theme.spacing.xs,
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  addButtonText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.background,
  },
  emptyIngredients: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textTertiary,
    textAlign: 'center',
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  ingredientInfo: {
    flex: 1,
  },
  ingredientName: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  ingredientMeta: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  amountPill: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    marginRight: theme.spacing.md,
  },
  amountPillText: {
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.accent,
  },
  totalsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
  },
  totalsTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.md,
  },
  totalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  totalItem: {
    width: '30%',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  totalLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textTertiary,
    marginBottom: 2,
  },
  totalValue: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  totalUnit: {
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.regular,
    color: theme.colors.textSecondary,
  },
  favOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: theme.colors.background,
    zIndex: 10,
  },
  favContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  favHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
});
