# MyShape — Data Model

Модуль 14. Завдання №1. Проєктування даних.

## 1. Сутності MVP

| Сутність | Призначення |
|---|---|
| User | Профіль, цільова вага, харчові обмеження |
| Product | Каталог продуктів, калорійність та харчові характеристики |
| FoodEntry | Щоденник харчування |
| WeightEntry | Історія зважувань та прогрес |

## 2. Поля сутностей

### User

| Поле | Тип | Обов’язкове | Опис |
|---|---|---|---|
| id | string | Так | Унікальний ID |
| name | string | Ні | Ім’я |
| targetWeight | number | Так | Цільова вага, кг |
| dietaryRestrictions | DietaryRestriction[] | Так | Харчові обмеження, може бути порожнім |
| createdAt | string | Так | Дата створення |

### Product

| Поле | Тип | Обов’язкове | Опис |
|---|---|---|---|
| id | string | Так | Унікальний ID |
| name | string | Так | Назва |
| caloriesPer100g | number | Так | Ккал на 100 г |
| glutenFree | boolean або null | Так | Відсутність глютену |
| lactoseFree | boolean або null | Так | Відсутність лактози |
| sugarFree | boolean або null | Так | Відсутність цукру |

### FoodEntry

| Поле | Тип | Обов’язкове | Опис |
|---|---|---|---|
| id | string | Так | Унікальний ID |
| userId | string | Так | ID користувача |
| productId | string | Так | ID продукту |
| quantity | number | Так | Маса порції, г |
| date | string | Так | Дата споживання |
| mealType | MealType | Так | Тип прийому їжі |

### WeightEntry

| Поле | Тип | Обов’язкове | Опис |
|---|---|---|---|
| id | string | Так | Унікальний ID |
| userId | string | Так | ID користувача |
| weight | number | Так | Вага, кг |
| date | string | Так | Дата зважування |

## 3. Зв’язки

| Зв’язок | Тип | Опис |
|---|---|---|
| User → FoodEntry | 1:N | Користувач має від нуля до багатьох записів харчування |
| User → WeightEntry | 1:N | Користувач має від нуля до багатьох зважувань |
| Product → FoodEntry | 1:N | Продукт може використовуватися у багатьох записах |

## 4. TypeScript-інтерфейси

```typescript
type DietaryRestriction = "glutenFree" | "lactoseFree" | "sugarFree";
type MealType = "breakfast" | "lunch" | "dinner" | "snack";

interface User {
  id: string;
  name?: string;
  targetWeight: number;
  dietaryRestrictions: DietaryRestriction[];
  createdAt: string;
}

interface Product {
  id: string;
  name: string;
  caloriesPer100g: number;
  glutenFree: boolean | null;
  lactoseFree: boolean | null;
  sugarFree: boolean | null;
}

interface FoodEntry {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  date: string;
  mealType: MealType;
}

interface WeightEntry {
  id: string;
  userId: string;
  weight: number;
  date: string;
}
```

## 5. Приклади об’єктів

Демонстраційні дані, не перевірений каталог харчових продуктів.

```typescript
const user: User = {
  id: "u001", name: "Анна", targetWeight: 60,
  dietaryRestrictions: ["lactoseFree"], createdAt: "2026-12-03"
};
const product: Product = {
  id: "p001", name: "Куряче філе відварене", caloriesPer100g: 165,
  glutenFree: true, lactoseFree: true, sugarFree: true
};
const foodEntry: FoodEntry = {
  id: "f001", userId: "u001", productId: "p001",
  quantity: 150, date: "2026-12-03", mealType: "lunch"
};
const weightEntry: WeightEntry = {
  id: "w001", userId: "u001", weight: 65, date: "2026-12-03"
};
```

## 6. ER-діаграма Mermaid

```mermaid
erDiagram
    USER ||--o{ FOOD_ENTRY : records
    USER ||--o{ WEIGHT_ENTRY : tracks
    PRODUCT ||--o{ FOOD_ENTRY : contains
    USER {
        string id PK
        string name "optional"
        number targetWeight
        array dietaryRestrictions
        string createdAt
    }
    PRODUCT {
        string id PK
        string name
        number caloriesPer100g
        boolean glutenFree "nullable"
        boolean lactoseFree "nullable"
        boolean sugarFree "nullable"
    }
    FOOD_ENTRY {
        string id PK
        string userId FK
        string productId FK
        number quantity
        string date
        string mealType
    }
    WEIGHT_ENTRY {
        string id PK
        string userId FK
        number weight
        string date
    }
```

## 7. Правила цілісності та розрахунків

- ID унікальні в межах сутності; зовнішні ключі посилаються на наявні записи.
- Вага, цільова вага та маса порції — скінченні числа більші за нуль. Калорійність — скінченне невід’ємне число.
- Дати — дійсні календарні дати у форматі YYYY-MM-DD.
- Початкова вага записується у WeightEntry; поточна визначається за останньою датою. Для одного користувача допускається один запис ваги на день; повторне зважування оновлює його.
- Калорійність порції = caloriesPer100g × quantity / 100. Приклад: 165 × 150 / 100 = 247,5 ккал.
- Денний підсумок — сума калорій порцій користувача за вибрану дату; за відсутності записів — 0. Округлення лише під час відображення.
- null означає невідому характеристику; продукт відповідає активним фільтрам лише якщо всі вибрані характеристики мають значення true. Невідомі дані позначаються окремо. Фільтр не гарантує медичної безпечності.
- Редагування або видалення запису харчування змінює розрахований підсумок. Каталог у MVP фіксований, щоб не змінювати історичні розрахунки.

## 8. Проєктні рішення

Для MVP пропонується локальний каталог і LocalStorage для одного локального профілю, без серверної авторизації. Денний підсумок і графік є похідними даними, а не окремими сутностями. AI-прогноз, планування меню, сповіщення та інтеграції не входять у модель MVP.

Основа: MyShape_Project_Design_Final.pdf, розділ 7 «Оновлений MVP». Модель покриває M01–M05. Реалізація застосунку на цьому етапі не виконується.
