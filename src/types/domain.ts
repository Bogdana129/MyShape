export type Sex = "female" | "male";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type CalorieAdjustment = "deficit" | "maintain" | "surplus";

export type ProductSource = "catalog" | "custom";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface UserProfile {
  id: string;
  displayName: string;
  sex: Sex;
  ageYears: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  updatedAt: string;
}

export interface CaloriePlan {
  bmr: number;
  tdee: number;
  targetCalories: number;
  adjustment: CalorieAdjustment;
  formula: "mifflin-st-jeor";
}

export interface Product {
  id: string;
  name: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  fatPer100g: number;
  carbsPer100g: number;
  source: ProductSource;
  /** Slug категорії; відсутнє — без категорії. */
  categorySlug?: string;
}

export interface ProductCategory {
  slug: string;
  name: string;
  sortOrder: number;
}

export interface FoodEntry {
  id: string;
  date: string;
  mealType: MealType;
  productId: string;
  productName: string;
  grams: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  createdAt: string;
}

export interface DailySummary {
  date: string;
  consumedCalories: number;
  protein: number;
  fat: number;
  carbs: number;
  targetCalories: number;
  remainingCalories: number;
}

export interface WeightProgress {
  targetWeightKg: number;
  latestWeightKg: number | null;
  remainingKg: number | null;
  changeFromStartKg: number | null;
  entries: WeightEntry[];
}

export interface AppState {
  profile: UserProfile | null;
  products: Product[];
  foodEntries: FoodEntry[];
  weightEntries: WeightEntry[];
}
