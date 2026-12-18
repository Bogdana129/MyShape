# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 1. Про проєкт

MyShape — вебзастосунок для контролю харчування, підрахунку калорій і відстеження прогресу до цільової ваги. Користувач один раз задає профіль, отримує персональну добову норму калорій (Mifflin–St Jeor) і далі веде щоденник їжі та журнал зважувань. Застосунок створено для дорослих, які самостійно хочуть зменшити, утримати або набрати вагу; медичний супровід, дитяче харчування та раціони для вагітності не підтримуються. Деталі й межі MVP — у [docs/PROJECT_CONCEPT.md](docs/PROJECT_CONCEPT.md).

## 2. Стек

- **Next.js 16.5.0** з App Router (`src/app`). Версія має несумісні зміни порівняно зі старішими — перед написанням коду читай відповідний розділ у `node_modules/next/dist/docs/` (див. `AGENTS.md`). У `next.config.ts` увімкнено `cacheComponents: true` і `partialPrefetching: true`. Макети використовують глобальні типи `LayoutProps<"/">` / `PageProps`.
- **React 19.3.1**, **TypeScript 5** у режимі `strict`, псевдонім шляхів `@/*` → `src/*`.
- **Tailwind CSS 4.3.3**, підключений через Turbopack-лоадер `@tailwindcss/turbopack` у `next.config.ts`; глобальні стилі — `src/app/globals.css`.
- **ESLint 10** з плоскою конфігурацією `eslint.config.mjs` (`eslint-config-next` core-web-vitals + typescript).
- **Дані MVP** зберігаються лише в браузері, у `localStorage` під ключем `myshape.v1`. Сервера, API-маршрутів і автентифікації немає. Базу даних Supabase (15 таблиць) вже створено, але застосунок її поки не використовує (див. розділ 4).

## 3. Структура

| Шлях | Призначення | Стан |
| --- | --- | --- |
| `src/app/layout.tsx`, `globals.css` | спільний макет: бічна панель з логотипом і меню (на вузькому екрані — шапка), `<main>`, мова `uk`, шрифт Manrope з кирилицею; дизайн-токени (`docs/DESIGN.md`) | є (MSH-05) |
| `src/app/page.tsx` | головна `/`: дані профілю й добова норма або запрошення заповнити профіль | є (MSH-05 – MSH-07, MSH-15) |
| `src/app/not-found.tsx` | сторінка 404 для невідомих адрес: серверний компонент у спільному макеті, посилання на головну | є (MSH-15) |
| `src/app/profile/page.tsx` | форма профілю та цільової ваги з добовою нормою | є (MSH-06, MSH-07) |
| `src/app/products/page.tsx` | каталог: пошук продуктів і додавання власних | є (MSH-08, MSH-15) |
| `src/app/diary/page.tsx` | щоденник: записи дня, підсумок, зміна й видалення; без профілю — запрошення | є (MSH-09 – MSH-11) |
| `src/app/progress/page.tsx` | журнал зважувань і прогрес до цілі; без профілю — запрошення | є (MSH-12, MSH-13) |
| `src/components/ui/` | базові компоненти без `"use client"`: `button` (`Button`, `ButtonLink`), `field` (`Input`, `Select`, `FieldError`, `fieldErrorProps`), `card`, `heading` (`PageTitle`, `SectionTitle`), `status-message`, `stat`; стани екрана (розділ «UI States» у `docs/PROJECT_DESIGN.md`): `skeleton`, `empty-state`, `error-state` | є (MSH-17) |
| `src/components/main-nav.tsx` | навігація між розділами (Головна, Профіль, Каталог, Щоденник, Прогрес) з іконками; поточний розділ має `aria-current="page"` | є (MSH-05, MSH-15) |
| `src/components/profile-form.tsx` | клієнтська форма профілю з поясненнями помилок біля полів | є (MSH-06) |
| `src/components/profile-required.tsx` | показує вміст лише за наявності профілю, інакше запрошення | є (MSH-06) |
| `src/components/overview-summary.tsx`, `loading.tsx` | дані профілю й норма на огляді; заглушка, поки читається `localStorage` (профіль, каталог, прогрес) | є (MSH-06, MSH-07) |
| `src/components/screen-states.tsx` | стани екрана: скелетон, поки `loadScreenData()` чекає (Loading), і межа помилок через `catchError` з «Спробувати ще раз» (Error); використовують головна й щоденник | є |
| `src/components/overview-skeleton.tsx`, `diary-skeleton.tsx` | скелетони головної й щоденника | є |
| `src/components/calorie-plan-card.tsx` | BMR, TDEE, режим і норма калорій з профілю; норма в кільці, як «Баланс калорій» у прототипі (головна й профіль) | є (MSH-07) |
| `src/components/products-browser.tsx` | пошук без урахування регістру, фільтр за категорією, порожні стани, список, форма власного продукту | є (MSH-08, MSH-18) |
| `src/components/diary-view.tsx`, `food-entry-row.tsx` | порожній день («Додати першу порцію»), вибір дати, додавання порції за `docs/FORMS.md` (кнопка «Збереження…», захист від подвійного надсилання, помилка збереження), групи прийомів їжі; зміна й видалення запису | є (MSH-09, MSH-11, MSH-19) |
| `src/components/day-summary.tsx` | спожите за день, норма, залишок і позначка перевищення | є (MSH-10) |
| `src/components/progress-view.tsx`, `weight-progress-card.tsx` | форма й журнал зважувань; остання вага, різниця до цілі, зміна від старту | є (MSH-12, MSH-13) |
| `src/types/domain.ts` | типи доменної моделі | є (MSH-01) |
| `src/types/database.ts` | типи бази Supabase, згенеровані через MCP (див. розділ 4) | є |
| `src/lib/calories.ts` | розрахунок норми калорій і порцій (чисті функції) | є (MSH-02) |
| `src/lib/storage.ts` | читання / запис / скидання стану; каталог доповнюється під час читання; екрани напряму не використовують | є (MSH-03, MSH-04) |
| `src/lib/data.ts` | єдиний шар даних для екранів: `getAppState` / `saveAppState`, хук `useAppState()` (актуальний стан для клієнтських компонентів), геттери сутностей і обчислюваних зведень, мок-записи українською, деморежим `?demo=1` (лише для порожнього сховища); імітація станів `?simulate=` (`slow`, `error`, `empty`) лише в режимі розробки (`empty` — тільки показ через `useAppState`, сховище не змінюється) | є (MSH-16) |
| `src/lib/catalog.ts` | незмінний початковий каталог (19 продуктів із категоріями), довідник категорій (7) і `mergeCatalog` | є (MSH-04, MSH-18) |
| `src/lib/id.ts` | `createUuid`: UUID v4 через `crypto.randomUUID`, а поза безпечним контекстом (HTTP за мережевою IP-адресою) — через `crypto.getRandomValues`; усі нові `id` створюються лише ним | є |
| `src/lib/date.ts` | дати `YYYY-MM-DD`: локальна дата (`toLocalDateString`) і перевірка календарної дати (`isValidDateString`) для щоденника, журналу ваги й шару даних | є |
| `src/lib/number-input.ts` | розбір чисел із полів форм (ціле, один знак після коми, кома або крапка) | є (MSH-08) |
| `src/lib/profile.ts` | перевірка форми профілю за межами моделі та збереження профілю | є (MSH-06) |
| `src/lib/products.ts` | пошук за підрядком назви, фільтр за категорією, стан списку (порожній / нічого не знайдено), перевірка й створення власного продукту | є (MSH-08, MSH-18) |
| `src/lib/diary.ts` | записи щоденника зі знімком, підсумок дня, зміна й видалення записів | є (MSH-09 – MSH-11) |
| `src/lib/weight.ts` | журнал зважувань (одна дата — один запис, оновлення поточної ваги) і прогрес до цілі | є (MSH-12, MSH-13) |
| `tests/` | Playwright-тести; назви містять номери критеріїв `MSH-XX.N` (N — пункт розділу в `ACCEPTANCE_CRITERIA.md`) | є (MSH-02 – MSH-13) |
| `tests/profile-save-flow.spec.ts` | регресія: збережений профіль, власний продукт і зважування видно на раніше відкритих сторінках без оновлення | є |
| `tests/current-behavior.spec.ts` | регресія поточної поведінки поза критеріями: вага й ціль на головній (і після зважування), підсумок дня після додавання й видалення порції, пошук каталогу (не пише у сховище, скидається після перезавантаження, доданий продукт одразу в результатах) | є |
| `tests/msh-19-food-entry-form.spec.ts` | форма «Додати порцію» за критеріями `docs/FORMS.md` | є (MSH-19) |
| `tests/msh-18-catalog-filters.spec.ts` | пошук, фільтр за категорією, порожні стани каталогу | є (MSH-18) |
| `tests/home-ui-states.spec.ts` | стани Empty і Error головної, «Спробувати ще раз», `?simulate=` не діє в продакшн-збірці (тест сам збирає її й запускає на порту 3100) | є |
| `tests/diary-ui-states.spec.ts` | стани Empty (порожній день, `?simulate=empty`) і Error щоденника, «Спробувати ще раз» | є |
| `tests/ui-components.spec.ts` | базові компоненти: немає дубльованої розмітки, однакові класи елементів на екранах | є (MSH-17) |
| `tests/data.spec.ts` | мок-дані, шар даних і деморежим | є (MSH-16) |
| `tests/navigation.spec.ts` | навігація за Screen Map, підсвічування активного пункту, сторінка 404 | є (MSH-15) |
| `tests/helpers/` | допоміжне для тестів: сховище в пам'яті, контрольні профілі, підготовка стану в браузері | є |
| `.github/workflows/playwright.yml` | CI: Ubuntu 24.04, Node 24, лише Chromium, тести Playwright | є |
| `supabase/migrations/` | SQL застосованих міграцій (див. розділ 4) | є |
| `supabase/tests/schema_checks.sql` | перевірка схеми бази: структура, зв'язки, обмеження, права, RLS, каскад; запускається через MCP | є (MSH-14) |
| `supabase/backups/` | логічні резервні копії схеми перед міграціями: знімок, відбиток і SQL відкату; лише локально, у `.gitignore`, у репозиторій не потрапляють | є локально (MSH-14) |
| `public/` | статичні файли | є |
| `docs/` | документація проєкту | є |

Клієнтські компоненти, що читають `localStorage`, рендеряться лише в браузері: `use(browser())` з `react-dom` усередині `<Suspense>` на сторінці (див. `node_modules/next/dist/docs/app/guides/single-page-applications.md`).

У браузерних тестах шукай повідомлення про стан через `page.locator("main").getByRole("status")`: індикатор режиму розробки Next.js теж має `role="status"`.

Документація:
- [docs/PROJECT_CONCEPT.md](docs/PROJECT_CONCEPT.md) — концепція, функції MVP і те, що поза межами MVP.
- [docs/PROJECT_DESIGN.md](docs/PROJECT_DESIGN.md) — актуальна Screen Map: екрани, маршрути, модальні вікна, відкладене.
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) — сутності, межі полів, формули та TypeScript-інтерфейси.
- [docs/TASKS.md](docs/TASKS.md) — задачі MSH-01 … MSH-19, залежності, цільові файли й повідомлення комітів.
- [docs/design/](docs/design/) — знімки прототипу MyShape: `myshape-prototype-home.png` (головна), `myshape-prototype-diary.png` (щоденник), `myshape-prototype-catalog.png` (каталог), `initial.png` (початковий скріншот прототипу); `before.png` і `after.png` — головна до й після приведення до прототипу.
- [docs/DESIGN.md](docs/DESIGN.md) — дизайн-токени (кольори, радіуси, типографіка) за прототипом; задані в `src/app/globals.css` (див. розділ «Дизайн»).
- [docs/FORMS.md](docs/FORMS.md) — специфікація форм: поля, правила, тексти помилок і поведінка (форма «Додати порцію»).
- [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md) — критерії приймання з контрольними значеннями.

## 4. База даних (Supabase)

- Проєкт Supabase `ajgbrnomttsowbmmipsg`. Він підключений як MCP-сервер `supabase` через `.mcp.json`.
- **Стан:** схему з 15 таблиць створено, але застосунок до бази не підключений. Джерелом даних і далі лишається `localStorage`. Пакета `@supabase/supabase-js`, змінних середовища й клієнтського коду немає. Повна схема, зв'язки й ER-діаграма — у розділі «База даних Supabase» [docs/DATA_MODEL.md](docs/DATA_MODEL.md).
- **Застосовані міграції** (SQL кожної збережено в `supabase/migrations/<версія>_<назва>.sql`, версія збігається з версією в базі):
  - `20261206184057` `create_food_diary_tables` — `user_profile`, `products`, `food_entries`;
  - `20261210084016` `create_weight_entries` — `weight_entries`;
  - `20261216091511` `extend_schema_to_15_tables` — перейменування `user_profile` → `profiles`, `weight_entries` → `weight_history`, `food_entries` → `meal_items`; `user_id` і політики RLS; 11 нових таблиць (MSH-14).
- **Резервна копія перед MSH-14** зберігається лише локально на комп'ютері розробника (тека в `.gitignore`, у клоні репозиторію її немає): `supabase/backups/20261216_before_extend_schema/` — `snapshot.json` (схема й дані, усі таблиці були порожні), `fingerprint.sql` (відбиток схеми) і `restore.sql` (відкат; перевірено в транзакції: відбиток після відкату збігся з початковим).
- **Типи бази:** `src/types/database.ts`, згенеровані через MCP (`generate_typescript_types`). Файл не редагуй вручну: після кожної міграції генеруй його заново. Колонки з переліками там мають тип `string`; точні переліки беруться з `src/types/domain.ts` і `docs/DATA_MODEL.md`.
- **Перевірка схеми:** `supabase/tests/schema_checks.sql` — увесь файл одним запитом через `execute_sql`. Він виконує все в одній транзакції й наприкінці навмисно кидає виняток, щоб відкотити тестові дані: «SCHEMA CHECKS PASSED» означає успіх, «FAIL: …» — першу невдалу перевірку. Запускай після кожної міграції.

Таблиці схеми `public` (усі мають RLS):

| Таблиця | Сутність | Ключ і зв'язки |
| --- | --- | --- |
| `profiles` | `UserProfile` | `id uuid`; `user_id → auth.users` (`unique`, `on delete cascade`) — один профіль на користувача |
| `goals` | ціль ваги | `user_id → profiles.user_id`; одна активна ціль на користувача |
| `weight_history` | `WeightEntry` | `user_id → profiles.user_id`; `unique (user_id, date)` — одна дата на користувача, повторне збереження — `upsert` з `onConflict: "user_id,date"` |
| `products` | `Product` | `id text`; каталог: `id` з `catalog-`, `source = 'catalog'`, `user_id` NULL; власний: `user_id → profiles.user_id`; `category_id → categories` |
| `categories` | категорія продуктів | довідник, `name` і `slug` унікальні |
| `meals` | прийом їжі | `user_id → profiles.user_id`; `unique (user_id, date, meal_type)` |
| `meal_items` | `FoodEntry` | `(meal_id, date, meal_type) → meals` (`on update/delete cascade`); `product_id → products` (`no action`) |
| `diets` | шаблон БЖВ | довідник, `name` унікальна |
| `user_diets` | обрана дієта | `user_id → profiles.user_id`, `diet_id → diets` (`restrict`); одна поточна дієта |
| `workouts` | тренування | `user_id → profiles.user_id` |
| `exercises` | вправа | `user_id` NULL — системна, інакше власна; назва унікальна в межах власника |
| `workout_exercises` | вправа в тренуванні | `workout_id → workouts` (`cascade`), `exercise_id → exercises` (`no action`); `unique (workout_id, position)` |
| `water_intake` | випита вода | `user_id → profiles.user_id`; кілька записів на день |
| `meal_plans` | запланована порція | `user_id → profiles.user_id`, `product_id → products` |
| `notifications` | нагадування | `user_id → profiles.user_id` |

Відповідність доменній моделі:
- Назви колонок — у `snake_case` від полів TypeScript (`caloriesPer100g` → `calories_per_100g`, `mealType` → `meal_type`).
- Дати — `date`, моменти часу — `timestamptz`, калорії й цілі числа — `integer`, вага, грами й нутрієнти — `numeric` з одним знаком після коми.
- Межі значень і переліки задано `check`-обмеженнями за `docs/DATA_MODEL.md`.
- Первинні ключі — `uuid`, крім `products.id` (`text`), бо каталожні `id` не є UUID.
- `updated_at` оновлює технічний тригер `set_updated_at` (12 таблиць); бізнес-логіки в базі немає.

Свідоме дублювання (узгодженість забезпечує застосунок, якщо не сказано інше):
- `profiles.current_weight_kg` — поточна вага; оновлюється зважуванням у `weight_history` за сьогодні або пізнішу дату, ніж наявне найновіше.
- `profiles.target_weight_kg` — поточна ціль і джерело для норми калорій; `goals` — історія цілей. Під час зміни цілі закрий активну ціль у `goals` і створи нову з тим самим значенням.
- `meal_items.date` і `meal_items.meal_type` повторюють `meals`; узгодженість гарантує складений зовнішній ключ, зміна в `meals` каскадно оновлює записи.

RLS і права:
- Власні дані (`profiles`, `goals`, `weight_history`, `meals`, `user_diets`, `workouts`, `water_intake`, `meal_plans`, `notifications`) — лише `user_id = auth.uid()`; `meal_items` і `workout_exercises` — через батьківський запис.
- Каталог продуктів, системні вправи, `categories` і `diets` читають `anon` і `authenticated`; змінює їх лише `service_role`. Каталог продуктів через API змінити не можна.
- `TRUNCATE` для `anon` і `authenticated` відкликано: він обходить RLS.

Свідомо відсутнє:
- `CaloriePlan`, `DailySummary` і `WeightProgress` — вони обчислюються і не зберігаються.
- `meal_items.product_name` не має `check`-межі довжини 1–80 (обговорено, але свідомо не застосовано).
- Каталог продуктів, категорії, дієти й системні вправи в базі не заповнено.

Відомі зауваження перевірки Supabase:
- Безпека: функція `public.rls_auto_enable()` (`SECURITY DEFINER`, подієвий тригер `ensure_rls`) не з наших міграцій, і її можуть викликати ролі `anon` і `authenticated`. Її поки не змінено.
- Продуктивність (INFO): складений FK `meal_items_meal_fkey` не має індексу на всі три колонки; пошук іде за `meal_items_meal_id_idx`. Індекси нових таблиць поки «не використовувалися», бо таблиці порожні.

Правила роботи з базою:
- Перед зміною схеми переглянь наявні таблиці.
- Схему змінюй лише міграцією (`apply_migration`). Спершу покажи мені повний SQL і застосовуй тільки після мого явного дозволу.
- Нові таблиці й колонки беруть назви, типи та межі з `docs/DATA_MODEL.md`.
- RLS залишай увімкненим на кожній новій таблиці.
- Перед міграцією, що змінює наявні таблиці, зроби резервну копію в `supabase/backups/<дата>_<опис>/` (локально, не комітиться) і перевір відкат у транзакції з `ROLLBACK`. Якщо копію зробити неможливо — зупинись і повідом мене.
- Після застосування міграції збережи її SQL у `supabase/migrations/` з версією з `list_migrations`, перегенеруй `src/types/database.ts` і запусти `supabase/tests/schema_checks.sql` (за потреби доповни його). Старі міграції повторно не запускай.

## 5. Команди

- `npm run dev` — запускає сервер розробки на http://localhost:3000 з гарячим перезавантаженням. Сервер розробки Next.js дозволяє запити лише з `localhost`; адреси `127.0.0.1`, `[::1]` і мережеві IPv4 цього комп'ютера додано в `allowedDevOrigins` у `next.config.ts`, інакше сторінка з такої адреси не гідратується і лишається на «Завантаження…».
- `npm run build` — продакшн-збірка; заодно перевіряє типи TypeScript. Кожна задача має завершуватися успішним `npm run build`.
- `npm run start` — запускає зібраний застосунок (після `npm run build`).
- `npm run lint` — перевірка коду ESLint.

- `npx playwright test` — тести Playwright за критеріями з `docs/ACCEPTANCE_CRITERIA.md`, лише Chromium. `webServer` сам запускає `npm run dev` на http://localhost:3000; локально вже запущений сервер на цьому порту використовується повторно, тож перед тестами переконайся, що порт 3000 вільний або зайнятий саме MyShape.

## 6. Правила коду

**Типи**
- Типи доменної моделі живуть лише в `src/types/domain.ts` і дослівно відповідають розділу TypeScript у `docs/DATA_MODEL.md`. Паралельних визначень тих самих сутностей не додавати.

**Розрахунки**
- `src/lib/calories.ts` містить лише чисті функції й не звертається до `localStorage`.
- `bmr = round(формула)`, `tdee = round(bmr × множник активності)`. Режим: `|поточна − ціль| < 0.5` → `maintain` (норма = `tdee`); ціль менша → `deficit`, `round(tdee × 0.85)`; ціль більша → `surplus`, `round(tdee × 1.10)`. Нижня межа норми — 1200 ккал для жінки, 1500 ккал для чоловіка.

**Округлення**
- Калорії — цілі, `Math.round` (половина вгору).
- Білки, жири, вуглеводи та вага — один знак після коми: `Math.round(x * 10) / 10`.

**Збереження даних**
- Компоненти й сторінки отримують і зберігають дані лише через `src/lib/data.ts`; `@/lib/storage` і `localStorage` напряму не використовують. Мок-дані живуть лише в `data.ts` і в сторінках не дублюються.
- Клієнтські компоненти показують збережені дані через `useAppState()`, а не копіюють `getAppState()` у власний `useState`: з `cacheComponents` Next.js ховає сторінку під час переходу разом зі станом React (Activity, див. `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`), і копія застаріває. `getAppState()` — лише для читання свіжого стану в обробниках подій перед зміною й `saveAppState`. У `useState` тримай тільки чернетки форм.
- Увесь стан (`AppState`) пишеться лише в ключ `localStorage` `myshape.v1`.
- Пошкоджений JSON або об’єкт без очікуваних масивів не кидає виняток: стан замінюється безпечним порожнім (профіль `null`, каталог, порожні журнали).
- `CaloriePlan`, `DailySummary` і `WeightProgress` завжди обчислюються і ніколи не зберігаються.
- `FoodEntry` зберігає знімок назви й нутрієнтів, тож зміна продукту не переписує минулі дні. Зміна грамів запису перераховує знімок із поточного продукту за `productId`.
- Профіль один зі стабільним `id`; повторне збереження оновлює `updatedAt`.
- Одна дата — один `WeightEntry`; повторне збереження дати замінює вагу. Запис за сьогодні або пізнішу дату оновлює `profile.currentWeightKg`, запис за ранішу дату, ніж наявне новіше зважування, — ні.
- Каталожні продукти мають стабільні `id` з префіксом `catalog-` і `source: "catalog"`; їх не можна змінити чи видалити, і під час заповнення каталогу вони не дублюються та не затирають власні продукти.

## Інтерфейс

- Маршрути — строго за Screen Map у [docs/PROJECT_DESIGN.md](docs/PROJECT_DESIGN.md); новий екран — спочатку в Screen Map.
- Екрани беруть дані тільки через `src/lib/data.ts` (мок-дані до модуля 20).
- `"use client"` — тільки для компонентів, яким це справді потрібно (стан, обробники подій, `localStorage`). Макет `layout.tsx`, сторінки й базові компоненти `components/ui/` лишаються серверними.
- Базові компоненти — у `src/components/ui/`. Перед створенням нового елемента перевір, чи немає готового в `components/ui/`.
- Не копіюй розмітку між екранами: повторюється двічі — винось у компонент.
- Кнопки, поля, тексти помилок, картки, заголовки, повідомлення про успіх і показники беруться з `src/components/ui/`; власних копій їхніх класів у сторінках і компонентах не створюй.
- Тексти інтерфейсу й назви продуктів — українською.
- Без збереженого профілю огляд, щоденник і прогрес показують запрошення заповнити профіль, а не нулі.
- Знімки прототипу — у [docs/design/](docs/design/): головна, щоденник і каталог. Вони — орієнтир вигляду, а не вимога до маршрутів: маршрути визначає Screen Map.

**Стани екрана** (розділ «UI States» у [docs/PROJECT_DESIGN.md](docs/PROJECT_DESIGN.md); зараз — Головна й Щоденник):
- **Loading** — скелетон основних блоків екрана з `Skeleton` (`components/ui/skeleton`), що повторює розмітку готового екрана, а не текст «Завантаження…». Скелетон містить прихований текст «Завантаження…» (`sr-only`): тести чекають, поки він зникне.
- **Empty** — `EmptyState`: повідомлення про відсутність даних і кнопка першої дії. Без профілю — запрошення «Заповнити профіль» (`ProfileRequired`); порожній день щоденника — «Додати першу порцію». Замість нулів показуй порожній стан.
- **Error** — `ErrorState`: повідомлення про помилку (`role="alert"`) і кнопка «Спробувати ще раз», що викликає `reset()` межі помилок (не `retry()`: той у переході спершу перезавантажує сторінку з сервера, хоча дані беруться з `localStorage`, і стара `ErrorState` лишається на екрані, поки триває запит). Loading і Error екрана задає обгортка `ScreenStates` (`src/components/screen-states.tsx`) навколо вмісту сторінки, під заголовком `PageTitle`.
- **Success** — `StatusMessage` (`role="status"`) після збереження: «Додано: …», «Профіль збережено.» тощо.
- **Імітація** — `?simulate=slow` (затримка 2 с), `?simulate=error`, `?simulate=empty` у `src/lib/data.ts`; діє лише при `process.env.NODE_ENV === "development"` і лише в браузері. `empty` змінює тільки показ через `useAppState()`; `getAppState()` і `saveAppState()` працюють зі справжніми даними, `localStorage` не змінюється.
- Новий екран зі станами: скелетон у `fallback` для `ScreenStates`, порожній стан через `EmptyState`, тести Empty і Error у `tests/<екран>-ui-states.spec.ts` (у `main` шукай `getByRole("alert")`: оголошувач маршрутів Next.js теж має `role="alert"`).

## Дизайн

- Дизайн-токени — у [docs/DESIGN.md](docs/DESIGN.md), значення — у `src/app/globals.css` (змінні `--ms-*` з темними значеннями для `prefers-color-scheme: dark`, підключені через `@theme inline`). Класи: кольори `canvas`, `surface`, `surface-muted`, `border`, `ink`, `ink-muted`, `primary`, `primary-hover`, `primary-soft`, `primary-ink`, `on-primary`, `accent`, `success`, `danger`, `danger-soft`; радіуси `rounded-card`, `rounded-control`; розміри `text-page-title`, `text-section-title`, `text-stat`. Шрифт — Manrope (`--font-sans`).
- Токени застосовано в `src/components/ui/`, спільному макеті (`layout.tsx`, `main-nav.tsx`) і на головному екрані. Там лише токени: без класів палітри Tailwind (`zinc`, `emerald`, `red`…), `white`/`black`, довільних кольорів `[#…]` і hex у коді. Інші екрани токенів поки не використовують; переводь екран на токени повністю і додай його файли до `TOKENIZED_FILES` у `tests/ui-components.spec.ts` (критерій MSH-17.8).
- Префікс `dark:` з токенами не потрібен: тема змінює значення змінних.
- Текст основного кольору на світлому чи `primary-soft` фоні — `text-primary-ink` (у темній темі він світлішає); `bg-primary` — лише для заливки під `text-on-primary`.
- Новий колір, радіус чи розмір — спершу в `docs/DESIGN.md` і `globals.css` (з темним значенням), потім у коді.
- Орієнтир вигляду — знімки в `docs/design/`; `before.png` і `after.png` показують головну до й після приведення до прототипу.

## 7. Робочий процес

1. Бери з [docs/TASKS.md](docs/TASKS.md) одну задачу за раз, у порядку номерів і з урахуванням залежностей.
2. Перед реалізацією прочитай критерії цієї задачі в [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md) і відповідну частину [docs/DATA_MODEL.md](docs/DATA_MODEL.md).
3. Покажи короткий план і список файлів, які будуть створені або змінені.
4. Реалізуй задачу лише в межах цих файлів.
5. Запусти `npm run build` і повідом, які критерії перевірено та з яким результатом (пройдено / не пройдено / не перевірено й чому).
6. Коміт — лише після мого дозволу, з повідомленням, указаним у задачі.

## 8. Заборони

Без мого явного дозволу:
- не роби комітів;
- не змінюй файли поза поточною задачею;
- не видаляй шаблонні файли, яких поточна задача не замінює.
