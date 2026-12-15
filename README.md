<div align="center">

<img src="assets/images/icon.png" alt="NutritionTracker app icon" width="120" />

# NutritionTracker

**A sleek, mobile-first calorie & macro tracker built for iOS**

[![React Native](https://img.shields.io/badge/React_Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo_SDK_58-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-12.13-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)

[![License](https://img.shields.io/badge/License-Private-red?style=flat-square)](#)
[![Platform](https://img.shields.io/badge/Platform-iOS-lightgrey?style=flat-square&logo=apple)](#)
[![PRs](https://img.shields.io/badge/PRs-not_accepted-red?style=flat-square)](#)

---

*Track calories, macros, sodium & sugar with a beautiful dark-mode interface.*
*Built for personal use on iPhone, including the foldable iPhone Duo.*

</div>

---

## Features

<table>
<tr>
<td width="50%">

### Tracker
- Animated SVG calorie ring with daily progress
- Color-coded macro bars (carbs, fat, protein)
- Sodium & sugar micro-nutrient tracking
- Date navigation with calendar bottom sheet
- Share/copy daily summary with macro analysis
- System tab bar (Tracker / Weight / Settings)

</td>
<td width="50%">

### Meal Tracking
- 4 meal categories (Breakfast, Lunch, Dinner, Snacks)
- Dual-mode food entry: Create Food (full form) & Add Food (simplified card)
- Servings multiplier (macros stored per 1 serving, scaled at display)
- Edit, delete, and move entries between meals
- Long-press context menu with iOS ActionSheet

</td>
</tr>
<tr>
<td width="50%">

### Food Search & Favorites
- Search across your favorites and recently logged foods
- Favorites system, most recently used first
- Recent foods with one-tap re-add (pre-fills last-used serving)

</td>
<td width="50%">

### Recipes
- Create compound foods from individual ingredients
- Recipe detail view with ingredient list & macro grid
- Soft delete (archived) preserving historical data integrity
- Auto-calculated nutrition totals

</td>
</tr>
<tr>
<td width="50%">

### Share Day
- One-tap share of full daily nutrition summary
- Per-meal breakdown with individual entries
- Daily totals with actual vs target goals
- Macro calorie composition (P/C/F percentages)
- Goal completion percentages

</td>
<td width="50%">

### Settings
- Customizable calorie, macro & micro goals
- Persistent settings synced to Firestore
- Silent anonymous auth -- no login required

</td>
</tr>
<tr>
<td width="50%">

### Trends
- Weekly & monthly intake vs maintenance
- Running calorie deficit/surplus for days elapsed
- Daily average and days-logged tracking
- Copy AI-digestible report to clipboard

</td>
<td width="50%">

### Weight Tracking
- Daily weigh-ins with backdating via calendar picker
- Time-scaled line chart with week/month/year windows
- Current / change / average stats per window
- Copy AI-digestible weight log to clipboard

</td>
</tr>
<tr>
<td colspan="2">

### iPhone Duo Support
- Content respects the side safe area, so nothing sits under the vertical status bar and Dynamic Island
- System tab bar moves into the side gutter as a vertical bar, closed and open
- Tracker splits into two columns on the open screen (summary left, meals right) and returns to one column when closed
- Layout follows the width the app is actually given, not the device model or orientation, so it adapts live as the phone folds

</td>
</tr>
<tr>
<td colspan="2">

### Home Screen Widget
- Calories, carbs, fat and protein as concentric rings, in the style of the Fitness rings, with `value/goal` lines in matching colours
- Small and medium sizes; the medium one adds two buttons: **+** opens add-food for the meal that fits the time of day, and the scale opens the Weight tab
- Updates whenever you log food in the app, and resets itself at midnight without the app being opened
- Written in TypeScript with `expo-widgets`, so it survives regenerating the iOS project

</td>
</tr>
</table>

---

## 🛠️ Tech Stack

<table>
<tr>
<th align="left">Category</th>
<th align="left">Technology</th>
</tr>
<tr>
<td><strong>Framework</strong></td>
<td>
  <img src="https://img.shields.io/badge/React_Native-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Expo-000020?style=flat-square&logo=expo&logoColor=white" />
</td>
</tr>
<tr>
<td><strong>Language</strong></td>
<td>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
</td>
</tr>
<tr>
<td><strong>Navigation</strong></td>
<td>
  <img src="https://img.shields.io/badge/Expo_Router-000020?style=flat-square&logo=expo&logoColor=white" />
</td>
</tr>
<tr>
<td><strong>Backend</strong></td>
<td>
  <img src="https://img.shields.io/badge/Firebase_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Cloud_Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black" />
</td>
</tr>
<tr>
<td><strong>Graphics</strong></td>
<td>
  <img src="https://img.shields.io/badge/React_Native_SVG-61DAFB?style=flat-square&logo=svg&logoColor=black" />
</td>
</tr>
<tr>
<td><strong>Gestures</strong></td>
<td>
  <img src="https://img.shields.io/badge/RN_Gesture_Handler-61DAFB?style=flat-square&logo=react&logoColor=black" />
</td>
</tr>
</table>

---

## 🏗️ Architecture

```
nutrition/
├── app/                          # Expo Router screens
│   ├── _layout.tsx               # Root stack layout (SafeArea + AppProvider)
│   ├── (tabs)/                   # Bottom tab group
│   │   ├── _layout.tsx           # Tab layout (system tab bar via native tabs)
│   │   ├── index.tsx             # Tracker (calorie ring, macros, meals; two columns when wide)
│   │   ├── weight.tsx            # Weigh-in logging + trend chart
│   │   └── settings.tsx          # Settings hub
│   ├── trends.tsx                # Weekly/monthly intake vs maintenance
│   ├── calorie-settings.tsx      # Edit calorie goal
│   ├── macros-settings.tsx       # Edit carbs/fat/protein split
│   ├── micros-settings.tsx       # Edit sodium/sugar goals
│   ├── meal/
│   │   └── [mealType].tsx        # Food search/add per meal
│   └── recipe/
│       ├── index.tsx             # Recipe list
│       └── create.tsx            # Recipe builder
├── components/                   # Reusable UI components
│   ├── MacroRings.tsx            # Fitness-style rings for calories and macros
│   ├── MacroBar.tsx              # Horizontal progress bar
│   ├── MealCategory.tsx          # Meal section card
│   ├── FoodEntryRow.tsx          # Individual food item row
│   ├── CalendarBottomSheet.tsx   # Date picker modal
│   ├── FoodOptionSheet.tsx       # "Add food" action sheet
│   ├── QuickAddModal.tsx         # Dual-mode: Create Food / Add Food
│   ├── RecipeDetailModal.tsx     # Recipe ingredients & actions
│   ├── WeightChart.tsx           # Time-scaled SVG weight line chart
│   └── FloatingTabBar.tsx        # Pill-style bottom tab bar (unused; replaced by native tabs)
├── context/
│   └── AppContext.tsx            # Global state provider
├── hooks/
│   ├── useAuth.ts                # Firebase anonymous auth
│   ├── useDay.ts                 # Real-time day data sync
│   ├── useSettings.ts            # User goals subscription
│   ├── useRecipes.ts             # Recipe CRUD + archive
│   ├── useFavorites.ts           # Favorite foods management
│   ├── useRecentFoods.ts         # Recent foods subscription
│   ├── useTrends.ts              # Weekly/monthly intake aggregation
│   ├── useWeights.ts             # Weigh-in subscription + logging
│   ├── useScrollToTopOnFocus.ts  # Reset tab scroll on focus
│   ├── useWidgetSync.ts          # Pushes today's totals to the Home Screen widget
│   └── useSearch.ts              # Search over your own foods
├── services/
│   ├── auth.ts                   # Auth state management
│   └── firestore.ts              # Firestore CRUD operations
├── constants/
│   ├── theme.ts                  # Design tokens (colors, spacing, fonts)
│   └── defaults.ts               # Default goals & meal config
├── types/
│   └── index.ts                  # TypeScript interfaces
├── widgets/
│   └── MacroWidget.tsx           # Home Screen widget (rings + quick actions)
├── plugins/
│   └── withPodDeploymentTarget.js # Raises pod deployment targets for Xcode 27
├── assets/images/
│   ├── icon.svg                  # App icon source (carrot on white)
│   └── icon.png                  # Rendered 1024×1024 icon
└── firebase.ts                   # Firebase initialization
```

---

## Data Model

```
Firestore
└── users/{uid}
    ├── settings/config           → UserSettings (goals)
    ├── days/{YYYY-MM-DD}         → DayDocument (meals + totals)
    │   ├── date: string
    │   ├── meals
    │   │   ├── breakfast.entries[]  → FoodEntry[]
    │   │   ├── lunch.entries[]     → FoodEntry[]
    │   │   ├── dinner.entries[]    → FoodEntry[]
    │   │   └── snacks.entries[]    → FoodEntry[]
    │   └── totals                  → NutritionTotals
    ├── recipes/{id}              → Recipe (compound foods)
    │   └── archived?: boolean      (soft delete)
    ├── favorites/{id}            → FavoriteFood
    │   └── lastUsed?: number       (sorted most recently used first)
    ├── recentFoods/{nameId}      → RecentFood (upserted by name, max 200)
    └── weights/{YYYY-MM-DD}      → WeightEntry (daily weigh-in, lb)

FoodEntry:
  - name, calories, carbs, fat, protein, sodium, sugar
  - servingAmount?, servingUnit?   (per 1 serving from label)
  - servings?                      (consumption multiplier)
  - recipeId?                      (source recipe reference)

Totals are computed at write time: macro × servings for each entry.
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 20.x
- **Expo CLI** (`npx expo`)
- **Xcode 27** with an iOS 27 simulator or a connected iPhone (Expo SDK 58 is the first SDK that supports the scene-based lifecycle iOS 27 requires)

### Installation

```bash
# Clone the repo
git clone https://github.com/ryanzola/nutrition.git
cd nutrition

# Install dependencies
npm install

# Build and run on a simulator or connected device
npx expo run:ios
```

### App Icon

The icon is drawn in `assets/images/icon.svg`. After editing it, re-render the PNG and regenerate the native project:

```bash
rsvg-convert -w 1024 -h 1024 assets/images/icon.svg -o assets/images/icon.png
npx expo prebuild -p ios
```

### Home Screen Widget

The widget shares data with the app through the App Group `group.com.ryanzola.nutritiontracker`. To build for a device, open `ios/NutritionTracker.xcworkspace`, and under **Signing & Capabilities** pick your team for both the `NutritionTracker` and `ExpoWidgetsTarget` targets. The team is not stored in `app.json`, so repeat this after `npx expo prebuild --clean`.

### Firebase Setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable **Anonymous Authentication** under Authentication → Sign-in method
3. Create a **Cloud Firestore** database
4. Set security rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

5. Update `firebase.ts` with your project config

---

## Roadmap

- [x] Core calorie & macro tracking
- [x] Sodium & sugar micro-nutrient bars
- [x] Servings multiplier (label-based, scaled at display)
- [x] Recipe / compound food builder
- [x] Recipe detail view + soft delete
- [x] Calendar date navigation
- [x] Customizable nutrition goals
- [x] Favorites system for quick food access
- [x] Search your own foods (favorites + recent)
- [x] Dual-mode food entry (Create Food / Add Food)
- [x] Share daily nutrition summary
- [x] Weekly & monthly trends (intake vs maintenance)
- [x] Daily weight tracking with trend chart
- [x] Bottom tab navigation (Tracker / Weight / Settings)
- [x] AI-digestible clipboard reports (trends + weight)
- [x] Expo SDK 58 / iOS 27 support
- [x] iPhone Duo support (side safe area, gutter tab bar, two-column Tracker)
- [x] Custom app icon
- [x] Home Screen widget with macro rings and quick actions
- [ ] Recipe editing ([#8](https://github.com/ryanzola/nutrition/issues/8))
- [ ] Barcode scanning ([#7](https://github.com/ryanzola/nutrition/issues/7))

---

<div align="center">

**Built with ☕ and obsessive macro counting**

</div>
