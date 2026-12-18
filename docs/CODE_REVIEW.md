# Code Review MyShape

- **Дата:** 2026-12-17
- **Охоплення:** `src/app/`, `src/components/`, `src/lib/` (стан коду на коміті `3122c09`).
- **Критерії:** правила [CLAUDE.md](../CLAUDE.md) (доступ до даних лише через `src/lib/data.ts`, компоненти з `src/components/ui/`, дизайн-токени, «повторюється двічі — винось у компонент», межі задачі) і принцип єдиної відповідальності.
- **Типи проблем:** 1 — надто великі файли; 2 — змішані завдання; 3 — зайва функціональність; 4 — незрозуміла структура; 5 — зміна зайвих файлів.
- **Пріоритети:** високий, середній, низький.
- **Номери рядків** у розділах 1–6 зафіксовано на коміті `3122c09`, до виправлень пунктів 7 (`d4c9a80`) і 4 (`bea47e7`). Після виправлень частина рядків зсунулася: у `src/lib/data.ts` — на один рядок униз, а коду з пунктів 4 і 7 у `src/lib/diary.ts` більше немає.

## 1. Розмір файлів

Десять найбільших файлів у `src/app/`, `src/components/`, `src/lib/` за кількістю рядків (`wc -l`):

| # | Файл | Рядків |
|---|---|---|
| 1 | `src/lib/data.ts` | 448 |
| 2 | `src/lib/diary.ts` | 255 |
| 3 | `src/components/diary-view.tsx` | 248 |
| 4 | `src/components/profile-form.tsx` | 212 |
| 5 | `src/components/products-browser.tsx` | 200 |
| 6 | `src/lib/products.ts` | 194 |
| 7 | `src/lib/profile.ts` | 170 |
| 8 | `src/lib/weight.ts` | 143 |
| 9 | `src/components/progress-view.tsx` | 129 |
| 10 | `src/lib/storage.ts` | 126 |

Сторінки в `src/app/` тонкі (до 71 рядка): уся логіка — у компонентах і `src/lib/`.

## 2. Рев'ю агента: три найбільші файли

Результати перевірки агентом (Claude Code), підготовлені для ручного рев'ю. Номери рядків — на коміті `3122c09`.

| Перевірка | `src/lib/data.ts` (448) | `src/lib/diary.ts` (255) | `src/components/diary-view.tsx` (248) |
|---|---|---|---|
| Розмір | Найбільший файл; мок-дані — рядки 51–212 (36 %) | Нормальний | Великий для одного компонента |
| Відповідальності | П'ять: мок-дані · деморежим · імітація станів · сховище й `useAppState` · геттери | Щоденник і загальні функції дат (68–88) | Показ дня · форма додавання · зміна й видалення записів |
| Доступ через `lib/data.ts` | Це сам шар даних | Чисті функції, сховища не торкаються | Лише `getAppState`, `saveAppState`, `useAppState` (25); підсумок дня рахує сам (57–59) |
| UI-компоненти | — | — | `Button`, `Card`, `EmptyState`, `Input`, `Select`, `FieldError`, `FormError`, `SectionTitle`, `StatusMessage`; зв'язка поля скопійована 4 рази (124–191) |
| Дизайн-токени | — | — | `text-zinc-500` (229), `divide-zinc-200` (231): екран ще не переведено на токени, що дозволено CLAUDE.md |
| Дублікати | Розбір дати `daysBefore` (162) повторює `diary.ts:81` | Перевірка прийому їжі (101 і 179), межі `1, 2000` (113 і 175), тип помилок (155 і 174) | Підсумок дня повторює `getDailySummary` (`data.ts:432–442`) |
| Назви | `loadDemoData` записує дані (242), `loadScreenData` імітує завантаження (288) | Зрозумілі | `added` — текст повідомлення про успіх (49) |

## 3. Ручне рев'ю

Ручне рев'ю виконав розробник за матеріалами розділу 2 і чеклістом нижче. Рядки — на коміті `0f9c95e`, після виправлень.

| Файл | Підтверджено вручну | Що перевірено |
|---|---|---|
| `src/lib/data.ts` | Так | `getDailySummary` (433–443) і `diary-view.tsx:57–59` містять однаковий виклик `summarizeDay(…)`; `diary-view.tsx` не імпортує `getDailySummary` — проблема 3 підтверджена |
| `src/lib/diary.ts` | Так | `parseMealType` і `parseGrams` (69–77) визначено один раз і викликано в рядках 103, 114, 165, 169; інших копій перевірки немає — виправлення пункту 7 правильне |
| `src/components/diary-view.tsx` | Так | 9 змінних стану (44–54), з них лише `date` стосується показу дня, решта — форми «Додати порцію» (141–201, обробник 61–104) — проблема 2 підтверджена |

## 4. Підтверджені проблеми

| # | Файл : рядки | Фрагмент коду | Тип | Пріоритет | Спосіб виправлення | Статус |
|---|---|---|---|---|---|---|
| 1 | `src/lib/data.ts` : 1–448 | `/* Мок-записи */` (43), `/* Деморежим */` (215), `/* Імітація станів екрана */` (255), `/* Отримання й збереження даних екранами */` (313) | 1 | середній | Розбиття (розділ 6) | Відкладено: правило «Мок-дані живуть лише в `data.ts`» не змінюється |
| 2 | `src/components/diary-view.tsx` : 44–54, 61–104, 141–201 | `const [saving, setSaving] = useState(false);` · `const savingRef = useRef(false);` | 2 | середній | Винести форму додавання в `food-entry-form.tsx` | Відкрито |
| 3 | `diary-view.tsx` : 57–59; `progress-view.tsx` : 33–35; `data.ts` : 400–423 | `summarizeDay(state.foodEntries, date, calculateCaloriePlan(state.profile).targetCalories)` | 3 | середній | Чисті функції від стану в `data.ts` (`selectDailySummary(state, date)`, `selectWeightProgress(state)`); геттери стануть обгортками | Виправлено |
| 4 | `src/lib/diary.ts` : 68–88; `src/lib/weight.ts` : 2 | `import { isValidDateString } from "@/lib/diary";` | 4 | середній | Перенести `toLocalDateString` і `isValidDateString` у `src/lib/date.ts`; `daysBefore` лишається в `data.ts` | Виправлено, `bea47e7` |
| 5 | 6 компонентів, 19 місць, наприклад `profile-form.tsx` : 125–137 | `<label htmlFor="ageYears" className="font-medium">…</label> <Input …/> <FieldError …/>` | 4 | середній | Компонент `Field` у `src/components/ui/field.tsx` | Відкрито |
| 6 | Коміти `06594e4`, `d8701f9` | `06594e4` (головний екран) змінив 22 файли, зокрема `src/components/ui/*` і критерій закритої MSH-17 (`ACCEPTANCE_CRITERIA.md:142`); `d8701f9` (стани щоденника) переписав `src/app/page.tsx` і видалив `overview-error-boundary.tsx` | 5 | середній | Зміни спільного коду й критеріїв інших задач — окремими комітами чи задачами | Прийнято до відома: зміни вже в `main`, відкат не потрібен |
| 7 | `src/lib/diary.ts` : 101–103, 113, 155, 174–181; `food-entry-row.tsx` : 13 | `MEAL_TYPES.includes(values.mealType as MealType) ? (values.mealType as MealType) : null` (двічі) · `parseOneDecimalInRange(…, 1, 2000)` (двічі) | 4 | низький | `parseMealType`, `parseGrams`, тип `FoodEntryEditErrors` у `diary.ts` | Виправлено, `d4c9a80` |
| 8 | `src/app/layout.tsx` : 11–14, 49; `globals.css` : 30 | `const geistMono = Geist_Mono({ … })`, клас `font-mono` ніде не використовується | 3 | низький | Прибрати шрифт або залишити свідомо (він описаний у `docs/DESIGN.md:40`) | Відкрито |
| 9 | `profile-form.tsx` : 81; `products-browser.tsx` : 104–124; `progress-view.tsx` : 106 | `<p className="rounded-md bg-emerald-50 p-3 text-emerald-900 …">` · `<p className="text-zinc-600 dark:text-zinc-400">Записів ще немає.</p>` | 4 | низький | `EmptyState` і плашка з `ui/` під час переведення екранів на токени | Відкрито |

## 5. Відхилені пункти

| Пункт | Причина відхилення |
|---|---|
| Видалити невикористані `getProfile`, `getProducts`, `getWeightEntries` (`data.ts:400–423`) | Функції вимагає задача MSH-16 (`docs/TASKS.md:131`) |
| Перенести мок-дані з `data.ts` в окремий файл | Суперечить правилу CLAUDE.md «Мок-дані живуть лише в `data.ts`»; правило не змінюється |
| Класи `zinc`/`emerald` на щоденнику, каталозі, прогресі й профілі як порушення | CLAUDE.md дозволяє їх на екранах, ще не переведених на токени; тест MSH-17.8 перевіряє саме це. Залишено як технічний борг у пункті 9 |
| `ACTIVITY_LABELS` у `profile-form.tsx:21`, а `MEAL_LABELS` у `diary.ts:20` | Питання стилю: обидва варіанти працюють, правил не порушено |
| `updateFoodEntry` повертає `ok: true` для неіснуючого запису (`diary.ts:169–172`) | Помилкою не підтверджено: поведінку не описано в `docs/FORMS.md` і критеріях |
| Ключ кешу `getAppStateSnapshot` містить увесь JSON стану (`data.ts:366`) | Для обсягів MVP у `localStorage` вплив на швидкодію не виявлено |
| Зайва умова `Object.keys(errors).length > 0` (`diary.ts:118`) | Не впливає на результат, а лише дублює наведені поруч перевірки на `null` |
| Фокус через `document.getElementById` (`diary-view.tsx:78`, `207`) | `id` полів стабільні й перевірені тестами MSH-19; на поведінку не впливає |

## 6. Кандидат на розбиття: `src/lib/data.ts`

| # | Відповідальність | Рядки | Що містить |
|---|---|---|---|
| 1 | Мок-дані | 47–212 | `MOCK_PROFILES`, `MOCK_CUSTOM_PRODUCTS`, шаблони записів і зважувань, `createMockFoodEntries`, `createMockWeightEntries`, `createDemoState` |
| 2 | Деморежим `?demo=1` | 214–252 | `DEMO_QUERY_PARAM`, `isUserDataEmpty`, `loadDemoData`, `isDemoRequested` |
| 3 | Імітація станів `?simulate=` (лише в режимі розробки) | 254–310 | `getSimulation`, `loadScreenData` |
| 4 | Сховище для екранів | 312–397 | `getAppState`, `saveAppState`, `subscribeAppState`, `getAppStateSnapshot`, `useAppState` |
| 5 | Геттери сутностей і зведень | 399–448 | `getProfile`, `getProducts`, `getCategories`, `getFoodEntries`, `getWeightEntries`, `getCaloriePlan`, `getDailySummary`, `getWeightProgress` |

Розбиття відкладено. Без зміни правила про мок-дані можна винести лише блок 3 в `src/lib/simulation.ts`, лишивши реекспорт у `data.ts`.

## 7. Виконані виправлення

| Пункт | Що зроблено | Перевірка | Коміт |
|---|---|---|---|
| 7 | Перевірку прийому їжі й ваги порції винесено в `parseMealType` і `parseGrams`; тип `FoodEntryEditErrors` замість трьох однакових описів (`diary.ts`, `food-entry-row.tsx`) | `npm run build` — успішно; `npx playwright test` — 133 passed | `d4c9a80` |
| 4 | `toLocalDateString` і `isValidDateString` перенесено в `src/lib/date.ts`; імпорти оновлено в `diary.ts`, `weight.ts`, `data.ts`, `diary-view.tsx`, `progress-view.tsx`; `daysBefore` лишився в `data.ts`; рядок про `date.ts` додано в CLAUDE.md | `npm run build` — успішно; `npx playwright test` — 133 passed | `bea47e7` |
| 3 | У `data.ts` додано чисті функції від стану `selectDailySummary(state, date)` і `selectWeightProgress(state)`; `getDailySummary` і `getWeightProgress` стали обгортками над ними; `diary-view.tsx` і `progress-view.tsx` викликають ці функції замість власних обчислень | `npm run build`, `npm run lint` — успішно; `npx playwright test` — 139 passed | — |
