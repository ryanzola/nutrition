/**
 * Dark theme tokens for the NutritionTracker app.
 *
 * Every colour, spacing value, border-radius, font-size, and font-weight used
 * across the UI is defined here so the design stays consistent and easy to
 * tweak in one place.
 */

export const theme = {
  // ── Colours ───────────────────────────────────────────────────────────
  colors: {
    /** Near-black app background */
    background: '#0D0D0F',
    /** Card / section backgrounds */
    surface: '#1A1A1E',
    /** Elevated cards, modals, sheets */
    surfaceElevated: '#242428',
    /** Subtle dividers & borders */
    border: '#2A2A2E',

    /** Primary text (white-ish) */
    textPrimary: '#F5F5F7',
    /** Secondary / muted text */
    textSecondary: '#8E8E93',
    /** Tertiary / dimmest text */
    textTertiary: '#636366',

    /** Calories — red ring fill */
    calories: '#F60000',
    /** Carbs — green */
    carbs: '#00DF00',
    /** Fat — teal */
    fat: '#00BFE4',
    /** Protein — purple */
    protein: '#A78AE7',
    /** Sodium — orange */
    sodium: '#FF6320',
    /** Sugar — yellow */
    sugar: '#FDE400',

    /** Brighter shades for coloured value text, as Fitness pairs with its rings */
    caloriesText: '#FA114F',
    carbsText: '#A6FF00',
    fatText: '#00FFF6',
    proteinText: '#A78AE7',

    /** Primary accent (green) */
    accent: '#00DF00',
    /** Warning / caution (yellow) */
    warning: '#FDE400',
    /** Destructive / delete actions */
    danger: '#F60000',
  },

  // ── Spacing ───────────────────────────────────────────────────────────
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    huge: 40,
  },

  // ── Border Radius ─────────────────────────────────────────────────────
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 999,
  },

  // ── Font Size ─────────────────────────────────────────────────────────
  fontSize: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    hero: 48,
  },

  // ── Font Weight ───────────────────────────────────────────────────────
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;

export type Theme = typeof theme;
