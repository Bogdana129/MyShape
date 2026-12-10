import type {
  ActivityLevel,
  CalorieAdjustment,
  CaloriePlan,
  Product,
  Sex,
  UserProfile,
} from "@/types/domain";

/** Множники активності з docs/DATA_MODEL.md. */
export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** Нижня межа добової норми, ккал. */
export const MIN_TARGET_CALORIES: Record<Sex, number> = {
  female: 1200,
  male: 1500,
};

const DEFICIT_FACTOR = 0.85;
const SURPLUS_FACTOR = 1.1;
/** Якщо |поточна − ціль| менше за цей поріг, режим — утримання. */
const MAINTAIN_THRESHOLD_KG = 0.5;

/** Поля профілю, потрібні для розрахунку плану. */
export type CaloriePlanInput = Pick<
  UserProfile,
  | "sex"
  | "ageYears"
  | "heightCm"
  | "currentWeightKg"
  | "targetWeightKg"
  | "activityLevel"
>;

/** Нутрієнти продукту на 100 г, потрібні для розрахунку порції. */
export type PortionProductInput = Pick<
  Product,
  "caloriesPer100g" | "proteinPer100g" | "fatPer100g" | "carbsPer100g"
>;

/** Знімок нутрієнтів порції. */
export interface PortionNutrients {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Округлення до одного знака після коми, половина вгору. */
export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Базовий обмін за Mifflin–St Jeor, ккал/добу, ціле. */
export function calculateBmr(
  input: Pick<CaloriePlanInput, "sex" | "ageYears" | "heightCm" | "currentWeightKg">,
): number {
  const base =
    10 * input.currentWeightKg + 6.25 * input.heightCm - 5 * input.ageYears;
  return Math.round(input.sex === "female" ? base - 161 : base + 5);
}

/** Добова витрата з урахуванням активності, ккал/добу, ціле. */
export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
}

/** Режим цілі за різницею поточної та цільової ваги. */
export function determineAdjustment(
  currentWeightKg: number,
  targetWeightKg: number,
): CalorieAdjustment {
  if (Math.abs(currentWeightKg - targetWeightKg) < MAINTAIN_THRESHOLD_KG) {
    return "maintain";
  }
  return targetWeightKg < currentWeightKg ? "deficit" : "surplus";
}

/** Повний план калорій для профілю. */
export function calculateCaloriePlan(input: CaloriePlanInput): CaloriePlan {
  const bmr = calculateBmr(input);
  const tdee = calculateTdee(bmr, input.activityLevel);
  const adjustment = determineAdjustment(
    input.currentWeightKg,
    input.targetWeightKg,
  );

  let target: number;
  if (adjustment === "deficit") {
    target = Math.round(tdee * DEFICIT_FACTOR);
  } else if (adjustment === "surplus") {
    target = Math.round(tdee * SURPLUS_FACTOR);
  } else {
    target = tdee;
  }

  return {
    bmr,
    tdee,
    targetCalories: Math.max(target, MIN_TARGET_CALORIES[input.sex]),
    adjustment,
    formula: "mifflin-st-jeor",
  };
}

/** Знімок калорій і нутрієнтів порції заданої ваги в грамах. */
export function calculatePortion(
  product: PortionProductInput,
  grams: number,
): PortionNutrients {
  return {
    calories: Math.round((product.caloriesPer100g * grams) / 100),
    protein: roundToOneDecimal((product.proteinPer100g * grams) / 100),
    fat: roundToOneDecimal((product.fatPer100g * grams) / 100),
    carbs: roundToOneDecimal((product.carbsPer100g * grams) / 100),
  };
}
