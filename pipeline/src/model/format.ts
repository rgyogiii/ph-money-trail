/** The words for large amounts, smallest first. */
const UNITS = [
  { value: 1_000_000, word: "million" },
  { value: 1_000_000_000, word: "billion" },
  { value: 1_000_000_000_000, word: "trillion" },
] as const;

/** U+2212, which stands before the peso sign of a negative amount. */
const MINUS = "−";

/**
 * Writes an amount in plain words, with one decimal at most.
 * The unit is chosen after rounding, so 999.95 million reads as 1 billion.
 * @example
 * formatPesos(12_440_000) // → "₱12.4 million"
 * formatPesos(950_000) // → "₱950,000"
 */
export function formatPesos(amount: number): string {
  const size = Math.abs(amount);
  const whole = Math.round(size);
  if (whole < 1_000_000) {
    const sign = amount < 0 && whole > 0 ? MINUS : "";
    return `${sign}₱${whole.toLocaleString("en-US")}`;
  }
  const sign = amount < 0 ? MINUS : "";
  const last = UNITS.length - 1;
  for (let i = 0; i <= last; i++) {
    const unit = UNITS[i];
    if (unit == null) continue;
    // Tenths of the unit, as a whole number: dividing once keeps 999.95 million exact.
    const tenths = Math.round(size / (unit.value / 10));
    if (tenths >= 10_000 && i < last) continue;
    const figure = (tenths / 10).toLocaleString("en-US", {
      maximumFractionDigits: 1,
    });
    return `${sign}₱${figure} ${unit.word}`;
  }
  return `${sign}₱${whole.toLocaleString("en-US")}`;
}

/**
 * Writes the exact amount with two decimals.
 * @example
 * formatPesosExact(12400000.5) // → "₱12,400,000.50"
 */
export function formatPesosExact(amount: number): string {
  const sign = amount < 0 ? MINUS : "";
  const figure = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}₱${figure}`;
}

/**
 * Writes a share as a whole percent. A share that rounds to 0 or to 100 without being it reads "under 1%",
 * "over 99%" or "over 100%", so no share looks exact. An office can pay out more than it was assigned.
 */
export function formatPercent(share: number): string {
  const rounded = Math.round(share * 100);
  if (rounded === 0 && share > 0) return "under 1%";
  if (rounded === 100 && share < 1) return "over 99%";
  if (rounded === 100 && share > 1) return "over 100%";
  return `${rounded}%`;
}

/** Writes a count with thousands separators: `1234567` → `1,234,567`. */
export function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}
