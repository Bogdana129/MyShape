"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import {
  ACTIVITY_LEVELS,
  profileToFormValues,
  saveProfile,
  validateProfileForm,
  type ProfileErrors,
  type ProfileField,
  type ProfileFormValues,
} from "@/lib/profile";
import { CaloriePlanCard } from "@/components/calorie-plan-card";
import { getAppState, getProfile, saveAppState } from "@/lib/data";
import type { ActivityLevel, UserProfile } from "@/types/domain";

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: "Майже без тренувань",
  light: "Легка — 1–3 рази на тиждень",
  moderate: "Помірна — 3–5 разів на тиждень",
  active: "Висока — 6–7 разів на тиждень",
  very_active: "Дуже висока або фізична робота",
};

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-invalid:border-red-600 dark:border-zinc-700 dark:bg-zinc-900";

function FieldError({ field, errors }: { field: ProfileField; errors: ProfileErrors }) {
  const message = errors[field];
  if (!message) {
    return null;
  }
  return (
    <p id={`${field}-error`} className="text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}

/** Атрибути доступності для поля з можливою помилкою. */
function errorProps(field: ProfileField, errors: ProfileErrors) {
  return errors[field]
    ? { "aria-invalid": true, "aria-describedby": `${field}-error` }
    : {};
}

/** Форма єдиного профілю. Працює лише в браузері, бо читає localStorage. */
export function ProfileForm() {
  use(browser("Профіль зберігається в localStorage браузера."));

  // Збережений профіль: від нього рахується норма, поки форма може містити незбережені зміни.
  const [savedProfile, setSavedProfile] = useState<UserProfile | null>(
    () => getProfile(),
  );
  const [values, setValues] = useState<ProfileFormValues>(() =>
    profileToFormValues(savedProfile),
  );
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saved, setSaved] = useState(false);

  function update<K extends ProfileField>(field: K, value: ProfileFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateProfileForm(values);
    if (!result.ok) {
      setErrors(result.errors);
      setSaved(false);
      return;
    }
    const next = saveProfile(getAppState(), result.input);
    saveAppState(next);
    setErrors({});
    setSavedProfile(next.profile);
    setValues(profileToFormValues(next.profile));
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-6">
      {savedProfile && <CaloriePlanCard profile={savedProfile} />}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {!savedProfile && (
          <p className="rounded-md bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
            Заповніть профіль, щоб отримати добову норму калорій.
          </p>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="displayName" className="font-medium">Ім’я</label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="given-name"
            className={inputClass}
            value={values.displayName}
            onChange={(event) => update("displayName", event.target.value)}
            {...errorProps("displayName", errors)}
          />
          <FieldError field="displayName" errors={errors} />
        </div>

        <fieldset className="flex flex-col gap-1" {...errorProps("sex", errors)}>
          <legend className="font-medium">Стать</legend>
          <div className="flex gap-6">
            {(
              [
                ["female", "Жінка"],
                ["male", "Чоловік"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="sex"
                  value={value}
                  checked={values.sex === value}
                  onChange={() => update("sex", value)}
                />
                {label}
              </label>
            ))}
          </div>
          <FieldError field="sex" errors={errors} />
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="ageYears" className="font-medium">Вік, років</label>
            <input
              id="ageYears"
              name="ageYears"
              type="text"
              inputMode="numeric"
              className={inputClass}
              value={values.ageYears}
              onChange={(event) => update("ageYears", event.target.value)}
              {...errorProps("ageYears", errors)}
            />
            <FieldError field="ageYears" errors={errors} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="heightCm" className="font-medium">Зріст, см</label>
            <input
              id="heightCm"
              name="heightCm"
              type="text"
              inputMode="numeric"
              className={inputClass}
              value={values.heightCm}
              onChange={(event) => update("heightCm", event.target.value)}
              {...errorProps("heightCm", errors)}
            />
            <FieldError field="heightCm" errors={errors} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="currentWeightKg" className="font-medium">Поточна вага, кг</label>
            <input
              id="currentWeightKg"
              name="currentWeightKg"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={values.currentWeightKg}
              onChange={(event) => update("currentWeightKg", event.target.value)}
              {...errorProps("currentWeightKg", errors)}
            />
            <FieldError field="currentWeightKg" errors={errors} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="targetWeightKg" className="font-medium">Цільова вага, кг</label>
            <input
              id="targetWeightKg"
              name="targetWeightKg"
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={values.targetWeightKg}
              onChange={(event) => update("targetWeightKg", event.target.value)}
              {...errorProps("targetWeightKg", errors)}
            />
            <FieldError field="targetWeightKg" errors={errors} />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="activityLevel" className="font-medium">Рівень активності</label>
          <select
            id="activityLevel"
            name="activityLevel"
            className={inputClass}
            value={values.activityLevel}
            onChange={(event) =>
              update("activityLevel", event.target.value as ProfileFormValues["activityLevel"])
            }
            {...errorProps("activityLevel", errors)}
          >
            <option value="">Оберіть рівень</option>
            {ACTIVITY_LEVELS.map((level) => (
              <option key={level} value={level}>
                {ACTIVITY_LABELS[level]}
              </option>
            ))}
          </select>
          <FieldError field="activityLevel" errors={errors} />
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
          >
            Зберегти профіль
          </button>
          <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
            {saved ? "Профіль збережено." : ""}
          </p>
        </div>
      </form>
    </div>
  );
}
