import type {
  ActivityLevel,
  AppState,
  Sex,
  UserProfile,
} from "@/types/domain";

/** Рівні активності в порядку показу. */
export const ACTIVITY_LEVELS: readonly ActivityLevel[] = [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
];

const SEXES: readonly Sex[] = ["female", "male"];

/** Значення полів форми профілю так, як їх ввів користувач. */
export interface ProfileFormValues {
  displayName: string;
  sex: Sex | "";
  ageYears: string;
  heightCm: string;
  currentWeightKg: string;
  targetWeightKg: string;
  activityLevel: ActivityLevel | "";
}

export type ProfileField = keyof ProfileFormValues;

export type ProfileErrors = Partial<Record<ProfileField, string>>;

/** Поля профілю, які задає користувач. id і updatedAt ставить saveProfile. */
export type ProfileInput = Omit<UserProfile, "id" | "updatedAt">;

export type ProfileValidationResult =
  | { ok: true; input: ProfileInput }
  | { ok: false; errors: ProfileErrors };

export const EMPTY_PROFILE_FORM: ProfileFormValues = {
  displayName: "",
  sex: "",
  ageYears: "",
  heightCm: "",
  currentWeightKg: "",
  targetWeightKg: "",
  activityLevel: "",
};

export const PROFILE_ERROR_MESSAGES = {
  displayName: "Вкажіть ім’я від 1 до 40 символів.",
  sex: "Оберіть стать.",
  ageYears: "Вік — ціле число від 16 до 80 років.",
  heightCm: "Зріст — ціле число від 120 до 230 см.",
  currentWeightKg: "Вага — від 30 до 300 кг, не більше одного знака після коми.",
  targetWeightKg: "Вага — від 30 до 300 кг, не більше одного знака після коми.",
  activityLevel: "Оберіть рівень активності.",
} as const satisfies Record<ProfileField, string>;

/** Ціле число в межах або null. */
function parseInteger(raw: string, min: number, max: number): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/** Число з не більше ніж одним знаком після коми (кома або крапка) в межах або null. */
function parseOneDecimal(raw: string, min: number, max: number): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d)?$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/** Перевіряє форму за межами з docs/DATA_MODEL.md. */
export function validateProfileForm(
  values: ProfileFormValues,
): ProfileValidationResult {
  const errors: ProfileErrors = {};

  const displayName = values.displayName.trim();
  if (displayName.length < 1 || displayName.length > 40) {
    errors.displayName = PROFILE_ERROR_MESSAGES.displayName;
  }

  const sex = SEXES.includes(values.sex as Sex) ? (values.sex as Sex) : null;
  if (!sex) {
    errors.sex = PROFILE_ERROR_MESSAGES.sex;
  }

  const ageYears = parseInteger(values.ageYears, 16, 80);
  if (ageYears === null) {
    errors.ageYears = PROFILE_ERROR_MESSAGES.ageYears;
  }

  const heightCm = parseInteger(values.heightCm, 120, 230);
  if (heightCm === null) {
    errors.heightCm = PROFILE_ERROR_MESSAGES.heightCm;
  }

  const currentWeightKg = parseOneDecimal(values.currentWeightKg, 30, 300);
  if (currentWeightKg === null) {
    errors.currentWeightKg = PROFILE_ERROR_MESSAGES.currentWeightKg;
  }

  const targetWeightKg = parseOneDecimal(values.targetWeightKg, 30, 300);
  if (targetWeightKg === null) {
    errors.targetWeightKg = PROFILE_ERROR_MESSAGES.targetWeightKg;
  }

  const activityLevel = ACTIVITY_LEVELS.includes(
    values.activityLevel as ActivityLevel,
  )
    ? (values.activityLevel as ActivityLevel)
    : null;
  if (!activityLevel) {
    errors.activityLevel = PROFILE_ERROR_MESSAGES.activityLevel;
  }

  if (
    !sex ||
    ageYears === null ||
    heightCm === null ||
    currentWeightKg === null ||
    targetWeightKg === null ||
    !activityLevel ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      displayName,
      sex,
      ageYears,
      heightCm,
      currentWeightKg,
      targetWeightKg,
      activityLevel,
    },
  };
}

/** Значення форми з наявного профілю або порожня форма. */
export function profileToFormValues(
  profile: UserProfile | null,
): ProfileFormValues {
  if (!profile) {
    return { ...EMPTY_PROFILE_FORM };
  }
  return {
    displayName: profile.displayName,
    sex: profile.sex,
    ageYears: String(profile.ageYears),
    heightCm: String(profile.heightCm),
    currentWeightKg: String(profile.currentWeightKg),
    targetWeightKg: String(profile.targetWeightKg),
    activityLevel: profile.activityLevel,
  };
}

/**
 * Створює або оновлює єдиний профіль: id стабільний,
 * updatedAt — момент збереження. Решта стану не змінюється.
 */
export function saveProfile(
  state: AppState,
  input: ProfileInput,
  now: Date = new Date(),
  createId: () => string = () => crypto.randomUUID(),
): AppState {
  return {
    ...state,
    profile: {
      id: state.profile?.id ?? createId(),
      ...input,
      updatedAt: now.toISOString(),
    },
  };
}
