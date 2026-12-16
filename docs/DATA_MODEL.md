# MyShape — модель даних

MVP зберігає стан одного користувача локально. Окремої сутності «користувач» з автентифікацією немає: профіль є єдиним записом налаштувань.

Схема бази Supabase (15 таблиць, багато користувачів, RLS) описана в розділі [База даних Supabase](#база-даних-supabase). Застосунок її поки не використовує; TypeScript-інтерфейси нижче описують стан у `localStorage`.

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
| `categorySlug` | `string` | ні | `slug` категорії з довідника `ProductCategory`; у каталожного продукту є завжди, у власного — за вибором; відсутнє або невідоме значення означає «без категорії» |

Каталожний продукт не редагується і не видаляється. Власний продукт можна створити. Редагування власного продукту змінює лише майбутні розрахунки; уже збережені записи щоденника лишаються зі знімком.

### ProductCategory

Категорія продуктів для фільтрації каталогу (MSH-18). Незмінний довідник у коді (`src/lib/catalog.ts`), у `localStorage` не пишеться.

| Поле | Тип | Обов’язкове | Правила |
| --- | --- | --- | --- |
| `slug` | `string` | так | стабільний ключ: `a-z0-9` і дефіси, унікальний |
| `name` | `string` | так | назва українською, 1–50 символів, унікальна |
| `sortOrder` | `number` | так | ціле; порядок у списку фільтра |

Довідник (у порядку `sortOrder`): `meat-fish-eggs` «М'ясо, риба та яйця», `dairy` «Молочні продукти», `grains-bread` «Крупи та хліб», `vegetables` «Овочі», `fruits` «Фрукти», `dishes` «Готові страви», `oils-fats` «Олії та жири».

Фільтр каталогу: «Усі категорії», одна категорія або «Без категорії» (продукти без `categorySlug` чи з невідомим значенням). Пошук за назвою і фільтр діють разом.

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

## Мок-дані та доступ до даних

Екрани отримують і зберігають дані лише через `src/lib/data.ts` (MSH-16). Він читає й пише `AppState` через `src/lib/storage.ts`, тож ключ `myshape.v1` і правила сховища не змінюються.

| Сутність | Мок-записи | Зміст |
| --- | --- | --- |
| `UserProfile` | 5 | Олена (профіль А, профіль деморежиму), Андрій (профіль Б), Ірина, Максим, Софія: дефіцит, утримання й профіцит |
| `Product` | 6 | власні продукти (`source: "custom"`), п'ять із категорією й один («Узвар без цукру») без неї; 19 каталожних продуктів беруться з `src/lib/catalog.ts` |
| `ProductCategory` | 7 | довідник категорій із `src/lib/catalog.ts`; `getCategories()` повертає його через `data.ts` |
| `FoodEntry` | 7 | шість порцій за сьогодні в усіх прийомах їжі й одна за вчора; знімок рахується `calculatePortion` |
| `WeightEntry` | 7 | щотижневі зважування від 72.4 до 70 кг, останнє — сьогодні |
| `CaloriePlan`, `DailySummary`, `WeightProgress` | — | не зберігаються: `getCaloriePlan`, `getDailySummary`, `getWeightProgress` обчислюють їх |

Дати записів щоденника й ваги рахуються від поточного дня (`createMockFoodEntries(today)`, `createMockWeightEntries(today)`), тож деморежим завжди показує сьогоднішній день.

Деморежим вмикає адреса з `?demo=1`. Демостан записується, лише якщо в сховищі немає профілю, записів щоденника, зважувань і власних продуктів. Наявні дані користувача ніколи не затираються.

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

## База даних Supabase

Схема `public` проєкту Supabase після міграції `20261216091511_extend_schema_to_15_tables` (MSH-14). Застосунок до бази ще не підключений, тому TypeScript-інтерфейси вище не змінювалися; типи рядків бази — у `src/types/database.ts` (генеруються, вручну не редагуються).

Загальні правила:

- Первинні ключі — `uuid` (`gen_random_uuid()`), крім `products.id` (`text`): каталожні `id` — стабільні рядки `catalog-*`.
- Назви колонок — `snake_case` від полів TypeScript. Дати — `date`, моменти — `timestamptz`, калорії та цілі — `integer`, вага, грами й нутрієнти — `numeric` з одним знаком після коми.
- Межі й переліки з розділу «Сутності» задано `check`-обмеженнями; рядки перевіряються після `btrim`.
- `created_at` є в усіх таблицях; `updated_at` — у таблицях, рядки яких змінюються, і його ставить тригер `set_updated_at`.
- Користувач — `auth.users`. Профіль прив'язаний до нього через `profiles.user_id`, а решта власних даних — через `user_id → profiles.user_id`. Видалення користувача каскадно видаляє всі його дані; каталог і довідники лишаються.
- RLS увімкнено на всіх таблицях. Власні дані доступні лише власнику (`user_id = auth.uid()`), довідники й каталог — лише для читання.

### Таблиці

| Таблиця | Сутність | Колонки (крім `id`, `created_at`, `updated_at`) | Обмеження |
| --- | --- | --- | --- |
| `profiles` | `UserProfile` | `user_id`, `display_name`, `sex`, `age_years`, `height_cm`, `current_weight_kg`, `target_weight_kg`, `activity_level` | межі `UserProfile`; `unique (user_id)` |
| `goals` | ціль ваги | `user_id`, `goal_type` (`lose`, `maintain`, `gain`), `start_weight_kg`, `target_weight_kg`, `start_date`, `target_date`, `status` (`active`, `achieved`, `abandoned`), `achieved_at` | вага 30–300; тип відповідає вагам з порогом 0.5 кг (як режим норми); `target_date > start_date`; `achieved_at` заповнено лише для `achieved`; одна активна ціль на користувача |
| `weight_history` | `WeightEntry` | `user_id`, `date`, `weight_kg` | 30–300 кг; `unique (user_id, date)` |
| `products` | `Product` | `name`, нутрієнти на 100 г, `source`, `user_id`, `category_id` | межі `Product`; `catalog-*` ⇔ `source = 'catalog'` ⇔ `user_id` порожній |
| `categories` | категорія продуктів | `name`, `slug`, `sort_order` | назва 1–50, `slug` — `a-z0-9` і дефіси; `name`, `slug` унікальні |
| `meals` | прийом їжі | `user_id`, `date`, `meal_type` | `unique (user_id, date, meal_type)` |
| `meal_items` | `FoodEntry` | `meal_id`, `date`, `meal_type`, `product_id`, `product_name`, `grams`, `calories`, `protein`, `fat`, `carbs` | межі `FoodEntry`; `(meal_id, date, meal_type)` збігається з `meals` |
| `diets` | шаблон БЖВ | `name`, `description`, `protein_pct`, `fat_pct`, `carbs_pct` | відсотки 0–100: або всі порожні, або всі заповнені й у сумі 100; `name` унікальна |
| `user_diets` | обрана дієта | `user_id`, `diet_id`, `start_date`, `end_date` | `end_date ≥ start_date`; одна поточна дієта (`end_date` порожня) на користувача |
| `workouts` | тренування | `user_id`, `date`, `title`, `duration_min`, `calories_burned`, `notes` | назва 1–80; 1–600 хв; 0–5000 ккал; нотатка до 500 символів |
| `exercises` | вправа | `user_id` (порожній — системна), `name`, `kind` (`cardio`, `strength`, `flexibility`, `other`), `met` | назва 1–80, унікальна в межах власника без урахування регістру; MET 0.5–25 |
| `workout_exercises` | вправа в тренуванні | `workout_id`, `exercise_id`, `position`, `sets`, `reps`, `weight_kg`, `duration_min`, `distance_km` | `unique (workout_id, position)`; є хоча б підходи, тривалість чи відстань; повтори лише з підходами |
| `water_intake` | випита вода | `user_id`, `date`, `amount_ml` | 1–5000 мл за запис; записів за день може бути кілька |
| `meal_plans` | запланована порція | `user_id`, `date`, `meal_type`, `product_id`, `grams`, `note` | 1–2000 г; нотатка до 200 символів |
| `notifications` | нагадування | `user_id`, `type` (`weigh_in`, `water`, `meal`, `workout`, `goal`, `system`), `title`, `body`, `scheduled_for`, `sent_at`, `read_at` | заголовок 1–100, текст до 500 символів |

### Зв'язки

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "user_id"
  PROFILES ||--o{ GOALS : "ставить"
  PROFILES ||--o{ WEIGHT_HISTORY : "зважується"
  PROFILES ||--o{ MEALS : "їсть"
  PROFILES |o--o{ PRODUCTS : "власні продукти"
  PROFILES ||--o{ USER_DIETS : "обирає"
  PROFILES ||--o{ WORKOUTS : "тренується"
  PROFILES |o--o{ EXERCISES : "власні вправи"
  PROFILES ||--o{ WATER_INTAKE : "п'є"
  PROFILES ||--o{ MEAL_PLANS : "планує"
  PROFILES ||--o{ NOTIFICATIONS : "отримує"
  CATEGORIES |o--o{ PRODUCTS : "групує"
  MEALS ||--o{ MEAL_ITEMS : "містить"
  PRODUCTS ||--o{ MEAL_ITEMS : "знімок"
  PRODUCTS ||--o{ MEAL_PLANS : "у плані"
  DIETS ||--o{ USER_DIETS : "обрана"
  WORKOUTS ||--o{ WORKOUT_EXERCISES : "містить"
  EXERCISES ||--o{ WORKOUT_EXERCISES : "виконується"

  AUTH_USERS {
    uuid id PK
  }
  PROFILES {
    uuid id PK
    uuid user_id FK,UK
    text display_name
    text sex
    int age_years
    int height_cm
    numeric current_weight_kg
    numeric target_weight_kg
    text activity_level
  }
  GOALS {
    uuid id PK
    uuid user_id FK
    text goal_type
    numeric start_weight_kg
    numeric target_weight_kg
    date start_date
    date target_date
    text status
  }
  WEIGHT_HISTORY {
    uuid id PK
    uuid user_id FK
    date date
    numeric weight_kg
  }
  PRODUCTS {
    text id PK
    uuid user_id FK
    uuid category_id FK
    text name
    int calories_per_100g
    text source
  }
  CATEGORIES {
    uuid id PK
    text name UK
    text slug UK
  }
  MEALS {
    uuid id PK
    uuid user_id FK
    date date
    text meal_type
  }
  MEAL_ITEMS {
    uuid id PK
    uuid meal_id FK
    date date FK
    text meal_type FK
    text product_id FK
    numeric grams
    int calories
  }
  DIETS {
    uuid id PK
    text name UK
    smallint protein_pct
    smallint fat_pct
    smallint carbs_pct
  }
  USER_DIETS {
    uuid id PK
    uuid user_id FK
    uuid diet_id FK
    date start_date
    date end_date
  }
  WORKOUTS {
    uuid id PK
    uuid user_id FK
    date date
    text title
    int duration_min
  }
  EXERCISES {
    uuid id PK
    uuid user_id FK
    text name
    text kind
  }
  WORKOUT_EXERCISES {
    uuid id PK
    uuid workout_id FK
    uuid exercise_id FK
    smallint position
  }
  WATER_INTAKE {
    uuid id PK
    uuid user_id FK
    date date
    int amount_ml
  }
  MEAL_PLANS {
    uuid id PK
    uuid user_id FK
    date date
    text meal_type
    text product_id FK
    numeric grams
  }
  NOTIFICATIONS {
    uuid id PK
    uuid user_id FK
    text type
    text title
    timestamptz scheduled_for
  }
```

Дії під час видалення:

- Видалення користувача (`auth.users`) каскадно видаляє профіль і всі дані з `user_id`, а через `meals` і `workouts` — `meal_items` і `workout_exercises`.
- Продукт, що є в `meal_items` або `meal_plans`, видалити не можна (`no action`). Так само не видаляються вправа з `workout_exercises` і дієта з `user_diets`.
- Видалення категорії лишає продукти без категорії (`set null`).

### Збереження ваги і свідоме дублювання

- **Зважування.** Одна дата на користувача — один рядок `weight_history`. Повторне збереження дати — `upsert` з конфліктом за `(user_id, date)`, а не лише за `date`. Новий або оновлений запис за сьогодні чи пізнішу дату, ніж наявне найновіше зважування, оновлює `profiles.current_weight_kg`; запис за ранішу дату — ні. Це правило `WeightEntry` вище, база його не перевіряє.
- **Ціль.** `profiles.target_weight_kg` — поточна ціль і джерело для норми калорій. `goals` — історія цілей. Зміна цілі в профілі закриває активну ціль (`status` → `achieved` з `achieved_at` або `abandoned`) і створює нову активну з тим самим `target_weight_kg` і `start_weight_kg = current_weight_kg`. База гарантує лише одну активну ціль; збіг значень забезпечує застосунок.
- **Прийом їжі.** `meal_items.date` і `meal_items.meal_type` повторюють `meals`, щоб записи читалися без об'єднання таблиць. Розбіжність неможлива: складений зовнішній ключ `(meal_id, date, meal_type)` відхиляє її, а зміна дати чи типу в `meals` каскадно оновлює записи. Перенести запис до іншого прийому їжі — змінити `meal_id`, `date` і `meal_type` разом.
- **Знімок продукту.** `meal_items` зберігає назву й нутрієнти на момент додавання, як `FoodEntry`.

### Відповідність `localStorage` і бази

| `AppState` | Таблиця |
| --- | --- |
| `profile` | `profiles` (+ `user_id`) |
| `products` | `products` (каталог — `user_id` порожній; власні — з `user_id`); `categorySlug` ↔ `category_id` через `categories.slug` |
| довідник `ProductCategory` (у коді) | `categories` (`slug`, `name`, `sort_order`) |
| `foodEntries` | `meals` + `meal_items` |
| `weightEntries` | `weight_history` (+ `user_id`) |

`goals`, `diets`, `user_diets`, `workouts`, `exercises`, `workout_exercises`, `water_intake`, `meal_plans` і `notifications` мають відповідники лише в базі: застосунок MVP їх не використовує.

Перевірка схеми — `supabase/tests/schema_checks.sql`; резервна копія стану до MSH-14 зберігається лише локально в `supabase/backups/20261216_before_extend_schema/` (тека в `.gitignore`, у репозиторії її немає).
