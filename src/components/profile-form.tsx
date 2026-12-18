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
import { calculateCaloriePlan } from "@/lib/calories";
import { getAppState, saveAppState, useAppState } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Select, fieldErrorProps } from "@/components/ui/field";
import { StatusMessage } from "@/components/ui/status-message";
import type { ActivityLevel, UserProfile } from "@/types/domain";

const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: "Майже без тренувань",
  light: "Легка — 1–3 рази на тиждень",
  moderate: "Помірна — 3–5 разів на тиждень",
  active: "Висока — 6–7 разів на тиждень",
  very_active: "Дуже висока або фізична робота",
};

function sameFormValues(a: ProfileFormValues, b: ProfileFormValues): boolean {
  return (Object.keys(a) as ProfileField[]).every((field) => a[field] === b[field]);
}

/** Форма єдиного профілю. Працює лише в браузері, бо читає localStorage. */
export function ProfileForm() {
  use(browser("Профіль зберігається в localStorage браузера."));

  // Збережений профіль: від нього рахується норма, поки форма може містити незбережені зміни.
  const savedProfile = useAppState().profile;
  const [values, setValues] = useState<ProfileFormValues>(() =>
    profileToFormValues(savedProfile),
  );
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saved, setSaved] = useState(false);

  // Профіль змінився поза формою (зважування оновило поточну вагу, інша вкладка):
  // поля без змін користувача показують нові значення, щоб «Зберегти» не затерло їх
  // старими; розпочаті правки лишаються.
  const [shownProfile, setShownProfile] = useState<UserProfile | null>(savedProfile);
  if (shownProfile !== savedProfile) {
    setShownProfile(savedProfile);
    if (sameFormValues(values, profileToFormValues(shownProfile))) {
      setValues(profileToFormValues(savedProfile));
    }
  }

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
    setValues(profileToFormValues(next.profile));
    setSaved(true);
  }

  return (
    <div className="flex flex-col gap-6">
      {savedProfile && <CaloriePlanCard plan={calculateCaloriePlan(savedProfile)} />}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {!savedProfile && (
          <p className="rounded-md bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
            Заповніть профіль, щоб отримати добову норму калорій.
          </p>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="displayName" className="font-medium">Ім’я</label>
          <Input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="given-name"
            value={values.displayName}
            onChange={(event) => update("displayName", event.target.value)}
            {...fieldErrorProps(errors.displayName, "displayName-error")}
          />
          <FieldError id="displayName-error" message={errors.displayName} />
        </div>

        <fieldset className="flex flex-col gap-1" {...fieldErrorProps(errors.sex, "sex-error")}>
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
          <FieldError id="sex-error" message={errors.sex} />
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="ageYears" className="font-medium">Вік, років</label>
            <Input
              id="ageYears"
              name="ageYears"
              type="text"
              inputMode="numeric"
              value={values.ageYears}
              onChange={(event) => update("ageYears", event.target.value)}
              {...fieldErrorProps(errors.ageYears, "ageYears-error")}
            />
            <FieldError id="ageYears-error" message={errors.ageYears} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="heightCm" className="font-medium">Зріст, см</label>
            <Input
              id="heightCm"
              name="heightCm"
              type="text"
              inputMode="numeric"
              value={values.heightCm}
              onChange={(event) => update("heightCm", event.target.value)}
              {...fieldErrorProps(errors.heightCm, "heightCm-error")}
            />
            <FieldError id="heightCm-error" message={errors.heightCm} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="currentWeightKg" className="font-medium">Поточна вага, кг</label>
            <Input
              id="currentWeightKg"
              name="currentWeightKg"
              type="text"
              inputMode="decimal"
              value={values.currentWeightKg}
              onChange={(event) => update("currentWeightKg", event.target.value)}
              {...fieldErrorProps(errors.currentWeightKg, "currentWeightKg-error")}
            />
            <FieldError id="currentWeightKg-error" message={errors.currentWeightKg} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="targetWeightKg" className="font-medium">Цільова вага, кг</label>
            <Input
              id="targetWeightKg"
              name="targetWeightKg"
              type="text"
              inputMode="decimal"
              value={values.targetWeightKg}
              onChange={(event) => update("targetWeightKg", event.target.value)}
              {...fieldErrorProps(errors.targetWeightKg, "targetWeightKg-error")}
            />
            <FieldError id="targetWeightKg-error" message={errors.targetWeightKg} />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="activityLevel" className="font-medium">Рівень активності</label>
          <Select
            id="activityLevel"
            name="activityLevel"
            value={values.activityLevel}
            onChange={(event) =>
              update("activityLevel", event.target.value as ProfileFormValues["activityLevel"])
            }
            {...fieldErrorProps(errors.activityLevel, "activityLevel-error")}
          >
            <option value="">Оберіть рівень</option>
            {ACTIVITY_LEVELS.map((level) => (
              <option key={level} value={level}>
                {ACTIVITY_LABELS[level]}
              </option>
            ))}
          </Select>
          <FieldError id="activityLevel-error" message={errors.activityLevel} />
        </div>

        <div className="flex items-center gap-4">
          <Button type="submit">
            Зберегти профіль
          </Button>
          <StatusMessage>{saved ? "Профіль збережено." : ""}</StatusMessage>
        </div>
      </form>
    </div>
  );
}
