# MyShape — модель даних

MVP зберігає стан одного користувача локально. Окремої сутності «користувач» з автентифікацією немає: профіль є єдиним записом налаштувань.

Дата без часу має формат `YYYY-MM-DD`. Момент часу зберігається як рядок ISO 8601. Ідентифікатори — рядки UUID. Числа ваги та порцій — десяткові кілограми й грами, не рядки.

## Зв’язки

- Профіль один. Він не має зовнішнього ключа.
- План калорій не зберігається окремо: його щоразу обчислюють із поточного профілю.
- Продукт має багато записів щоденника. Запис щоденника зберігає знімок назви та нутрієнтів, тож зміна продукту не переписує минулі дні.
- Запис ваги не залежить від продуктів. Остання вага в журналі є джерелом «поточної ваги» для прогресу. Поле `currentWeightKg` у профілі оновлюється під час збереження профілю і під час нового зважування за сьогодні або пізнішу дату.

```text
UserProfile 1 ──────── * WeightEntry
UserProfile 1 ──────── * FoodEntry
Product     1 ──────── * FoodEntry
UserProfile  →  CaloriePlan   (обчислюване, не зберігається)
```

## Сутності

### UserProfile

Налаштування людини та цільова вага.

| Поле | Тип | Обов’язкове | Правила |
| --- | --- | --- | --- |
| `id` | `string` | так | UUID |
| `displayName` | `string` | так | 1–40 символів після обрізання пробілів |
| `sex` | `Sex` | так | `"female"` або `"male"` |
| `ageYears` | `number` | так | ціле, 16–80 |
| `heightCm` | `number` | так | ціле, 120–230 |
| `currentWeightKg` | `number` | так | 30–300, один знак після коми |
| `targetWeightKg` | `number` | так | 30–300, один знак після коми |
| `activityLevel` | `ActivityLevel` | так | див. перелік нижче |
| `updatedAt` | `string` | так | ISO 8601 |

### CaloriePlan

Результат розрахунку. У сховище не пишеться.

| Поле | Тип | Зміст |
| --- | --- | --- |
| `bmr` | `number` | базовий обмін, ккал/добу, ціле |
| `tdee` | `number` | добова витрата з урахуванням активності, ккал/добу, ціле |
| `targetCalories` | `number` | норма споживання, ккал/добу, ціле |
| `adjustment` | `CalorieAdjustment` | `"deficit"`, `"maintain"` або `"surplus"` |
| `formula` | `"mifflin-st-jeor"` | зафіксована формула MVP |

Формула Mifflin–St Jeor:

- жінка: `10 × вага + 6.25 × зріст − 5 × вік − 161`
- чоловік: `10 × вага + 6.25 × зріст − 5 × вік + 5`

Вага береться з `currentWeightKg`, зріст — з `heightCm`, вік — з `ageYears`.

Множники активності:

| `activityLevel` | Множник | Значення для користувача |
| --- | --- | --- |
| `sedentary` | 1.2 | майже без тренувань |
| `light` | 1.375 | легка активність 1–3 рази на тиждень |
| `moderate` | 1.55 | помірна активність 3–5 разів на тиждень |
| `active` | 1.725 | висока активність 6–7 разів на тиждень |
| `very_active` | 1.9 | дуже висока активність або фізична робота |

Правила норми:

1. `bmr = round(формула)`, `tdee = round(bmr × множник)`.
2. Якщо `|currentWeightKg − targetWeightKg| < 0.5`, режим `maintain`, норма дорівнює `tdee`.
3. Якщо ціль менша за поточну вагу, режим `deficit`, норма = `round(tdee × 0.85)`.
4. Якщо ціль більша за поточну вагу, режим `surplus`, норма = `round(tdee × 1.10)`.
5. Норма не нижча за 1200 ккал для жінки і 1500 ккал для чоловіка.
6. `round` — округлення до найближчого цілого, половина вгору (`Math.round`).

### Product

Продукт каталогу або власний продукт. Нутрієнти вказані на 100 г.

| Поле | Тип | Обов’язкове | Правила |
| --- | --- | --- | --- |
| `id` | `string` | так | UUID; у каталозі стабільні рядки `catalog-*` |
| `name` | `string` | так | 1–80 символів після обрізання пробілів |
| `caloriesPer100g` | `number` | так | ціле, 0–900 |
| `proteinPer100g` | `number` | так | 0–100, один знак після коми |
| `fatPer100g` | `number` | так | 0–100, один знак після коми |
| `carbsPer100g` | `number` | так | 0–100, один знак після коми |
| `source` | `ProductSource` | так | `"catalog"` або `"custom"` |

Каталожний продукт не редагується і не видаляється. Власний продукт можна створити. Редагування власного продукту змінює лише майбутні розрахунки; уже збережені записи щоденника лишаються зі знімком.

### FoodEntry

Одна порція в щоденнику.

| Поле | Тип | Обов’язкове | Правила |
| --- | --- | --- | --- |
| `id` | `string` | так | UUID |
| `date` | `string` | так | `YYYY-MM-DD` |
| `mealType` | `MealType` | так | `breakfast`, `lunch`, `dinner`, `snack` |
| `productId` | `string` | так | посилання на `Product.id` |
| `productName` | `string` | так | знімок назви на момент додавання |
| `grams` | `number` | так | 1–2000, один знак після коми |
| `calories` | `number` | так | ціле, знімок |
| `protein` | `number` | так | знімок, один знак після коми |
| `fat` | `number` | так | знімок, один знак після коми |
| `carbs` | `number` | так | знімок, один знак після коми |
| `createdAt` | `string` | так | ISO 8601 |

Розрахунок порції:

- `calories = round(caloriesPer100g × grams / 100)`
- білки, жири, вуглеводи = округлення до одного знака: `round(valuePer100g × grams / 100 × 10) / 10`

### WeightEntry

Одне зважування.

| Поле | Тип | Обов’язкове | Правила |
| --- | --- | --- | --- |
| `id` | `string` | так | UUID |
| `date` | `string` | так | `YYYY-MM-DD`; одна дата — один запис |
| `weightKg` | `number` | так | 30–300, один знак після коми |
| `createdAt` | `string` | так | ISO 8601 |

Повторне збереження тієї самої дати замінює вагу, а не створює другий запис.

### DailySummary

Підсумок обраного дня. Обчислюється зі списку `FoodEntry` і `CaloriePlan`, не зберігається.

| Поле | Тип | Зміст |
| --- | --- | --- |
| `date` | `string` | обрана дата |
| `consumedCalories` | `number` | сума `calories` записів цієї дати |
| `protein` | `number` | сума білків |
| `fat` | `number` | сума жирів |
| `carbs` | `number` | сума вуглеводів |
| `targetCalories` | `number` | норма з профілю |
| `remainingCalories` | `number` | `targetCalories − consumedCalories`; від’ємне значення означає перевищення |

### WeightProgress

Зведення прогресу. Обчислюється з профілю та журналу ваги.

| Поле | Тип | Зміст |
| --- | --- | --- |
| `targetWeightKg` | `number` | ціль із профілю |
| `latestWeightKg` | `number \| null` | вага запису з найбільшою датою |
| `remainingKg` | `number \| null` | `latestWeightKg − targetWeightKg` |
| `changeFromStartKg` | `number \| null` | різниця між останнім і найдавнішим записом |
| `entries` | `WeightEntry[]` | журнал за зростанням дати |

## Сховище

Ключ `localStorage`: `myshape.v1`.

```ts
interface AppState {
  profile: UserProfile | null;
  products: Product[];
  foodEntries: FoodEntry[];
  weightEntries: WeightEntry[];
}
```

Порожній стан: `profile: null`, `products` містить лише каталог, обидва журнали порожні. Пошкоджений JSON не застосовується: застосунок повертається до порожнього стану й не падає.

## TypeScript-інтерфейси

Ці оголошення призначені для `src/types`. На етапі документації код застосунку не змінюється.

```ts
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
```

## Контрольні значення розрахунку

Жінка, 30 років, 165 см, 70 кг, ціль 65 кг, активність `moderate`:

- BMR = 1420
- TDEE = 2201
- режим `deficit`
- норма = 1871 ккал

Чоловік, 25 років, 180 см, 80 кг, ціль 80 кг, активність `moderate`:

- BMR = 1805
- TDEE = 2798
- режим `maintain`
- норма = 2798 ккал

Порція 150 г продукту з 165 ккал, 31 г білка, 3.6 г жиру і 0 г вуглеводів на 100 г дає знімок: 248 ккал, 46.5 г білка, 5.4 г жиру, 0 г вуглеводів.
