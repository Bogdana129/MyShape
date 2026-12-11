import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import {
  calculateBmr,
  calculateCaloriePlan,
  calculatePortion,
  calculateTdee,
  determineAdjustment,
  roundToOneDecimal,
  type CaloriePlanInput,
} from "../src/lib/calories";

// Критерії MSH-02 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-02.N — N-й пункт розділу MSH-02.
// Тести перевіряють чисті функції й не відкривають браузер.

const profileA: CaloriePlanInput = {
  sex: "female",
  ageYears: 30,
  heightCm: 165,
  currentWeightKg: 70,
  targetWeightKg: 65,
  activityLevel: "moderate",
};

const profileB: CaloriePlanInput = {
  sex: "male",
  ageYears: 25,
  heightCm: 180,
  currentWeightKg: 80,
  targetWeightKg: 80,
  activityLevel: "moderate",
};

test.describe("MSH-02. Розрахунок добової норми калорій", () => {
  test("MSH-02.1: профіль А дає BMR 1420, TDEE 2201, норму 1871 і дефіцит", () => {
    expect(calculateCaloriePlan(profileA)).toEqual({
      bmr: 1420,
      tdee: 2201,
      targetCalories: 1871,
      adjustment: "deficit",
      formula: "mifflin-st-jeor",
    });
  });

  test("MSH-02.2: профіль Б дає BMR 1805, TDEE 2798, норму 2798 і утримання", () => {
    expect(calculateCaloriePlan(profileB)).toEqual({
      bmr: 1805,
      tdee: 2798,
      targetCalories: 2798,
      adjustment: "maintain",
      formula: "mifflin-st-jeor",
    });
  });

  test("MSH-02.3: ціль на 0.4 кг нижча за поточну вагу дає утримання", () => {
    const plan = calculateCaloriePlan({ ...profileA, targetWeightKg: 69.6 });

    expect(plan.adjustment).toBe("maintain");
    expect(plan.targetCalories).toBe(plan.tdee);
  });

  test("MSH-02.4: ціль вища за поточну вагу дає профіцит і норму round(tdee × 1.10)", () => {
    const plan = calculateCaloriePlan({ ...profileB, targetWeightKg: 85 });

    expect(plan.adjustment).toBe("surplus");
    expect(plan.tdee).toBe(2798);
    expect(plan.targetCalories).toBe(Math.round(2798 * 1.1)); // 3078
  });

  test("MSH-02.5: норма не нижча за 1200 ккал для жінки і 1500 ккал для чоловіка", () => {
    const small = {
      ageYears: 80,
      heightCm: 150,
      activityLevel: "sedentary",
    } as const;

    const female = calculateCaloriePlan({
      ...small,
      sex: "female",
      currentWeightKg: 45,
      targetWeightKg: 40,
    });
    // Без нижньої межі: round(992 × 0.85) = 843.
    expect(female.tdee).toBe(992);
    expect(female.adjustment).toBe("deficit");
    expect(female.targetCalories).toBe(1200);

    const male = calculateCaloriePlan({
      ...small,
      sex: "male",
      currentWeightKg: 50,
      targetWeightKg: 45,
    });
    // Без нижньої межі: round(1252 × 0.85) = 1064.
    expect(male.tdee).toBe(1252);
    expect(male.adjustment).toBe("deficit");
    expect(male.targetCalories).toBe(1500);
  });

  test("MSH-02.6: порція 150 г дає 248 ккал, 46.5 г білка, 5.4 г жиру і 0 г вуглеводів", () => {
    const product = {
      caloriesPer100g: 165,
      proteinPer100g: 31,
      fatPer100g: 3.6,
      carbsPer100g: 0,
    };

    expect(calculatePortion(product, 150)).toEqual({
      calories: 248,
      protein: 46.5,
      fat: 5.4,
      carbs: 0,
    });
  });

  test("MSH-02.7: функції не читають і не змінюють localStorage", () => {
    // Пастки на глобальних сховищах браузера: будь-яке звернення фіксується.
    const accessed: string[] = [];
    const storageLog: string[] = [];
    const trapStorage = (name: string): Storage =>
      new Proxy({} as Storage, {
        get(_target, property) {
          storageLog.push(`${name}.${String(property)}`);
          return () => null;
        },
        set(_target, property) {
          storageLog.push(`${name}.${String(property)}=`);
          return true;
        },
      });

    const names = ["localStorage", "sessionStorage", "window"] as const;
    const originals = names.map((name) =>
      Object.getOwnPropertyDescriptor(globalThis, name),
    );
    for (const name of names) {
      const value = name === "window" ? {} : trapStorage(name);
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          accessed.push(name);
          return value;
        },
      });
    }

    try {
      // Контроль: пастка справді фіксує звернення до сховища.
      (globalThis as unknown as { localStorage: Storage }).localStorage.getItem("myshape.v1");
      expect(accessed).toEqual(["localStorage"]);
      expect(storageLog).toEqual(["localStorage.getItem"]);
      accessed.length = 0;
      storageLog.length = 0;

      // Усі експортовані функції модуля на контрольних значеннях.
      expect(calculateCaloriePlan(profileA).targetCalories).toBe(1871);
      expect(calculateCaloriePlan(profileB).targetCalories).toBe(2798);
      expect(calculateBmr(profileA)).toBe(1420);
      expect(calculateTdee(1420, "moderate")).toBe(2201);
      expect(determineAdjustment(70, 65)).toBe("deficit");
      expect(roundToOneDecimal(5.44)).toBe(5.4);
      expect(
        calculatePortion(
          { caloriesPer100g: 165, proteinPer100g: 31, fatPer100g: 3.6, carbsPer100g: 0 },
          150,
        ).calories,
      ).toBe(248);
    } finally {
      names.forEach((name, index) => {
        const original = originals[index];
        if (original) {
          Object.defineProperty(globalThis, name, original);
        } else {
          delete (globalThis as Record<string, unknown>)[name];
        }
      });
    }

    expect(accessed).toEqual([]);
    expect(storageLog).toEqual([]);

    // Додатково: у коді модуля немає звернень до сховищ браузера.
    const source = readFileSync(
      path.join(__dirname, "..", "src", "lib", "calories.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/localStorage|sessionStorage|\bwindow\b|\bdocument\b/);
  });
});
