/** Розбір чисел, введених у текстові поля форм. */

/** Ціле невід'ємне число в межах [min, max] або null. */
export function parseIntegerInRange(
  raw: string,
  min: number,
  max: number,
): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/**
 * Невід'ємне число з не більше ніж одним знаком після коми
 * (кома або крапка) в межах [min, max] або null.
 */
export function parseOneDecimalInRange(
  raw: string,
  min: number,
  max: number,
): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d)?$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}
