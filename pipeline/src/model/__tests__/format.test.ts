import { describe, expect, it } from "vitest";
import {
  formatCount,
  formatPercent,
  formatPesos,
  formatPesosExact,
} from "../format";

describe("formatPesos", () => {
  it.each([
    { amount: 12_400_000_000, text: "₱12.4 billion" },
    { amount: 12_000_000_000, text: "₱12 billion" },
    { amount: 1_234_000_000_000, text: "₱1.2 trillion" },
    { amount: 12_440_000, text: "₱12.4 million" },
    { amount: 1_000_000, text: "₱1 million" },
    { amount: 999_950_000, text: "₱1 billion" },
    { amount: 999_949_999, text: "₱999.9 million" },
    { amount: 950_000, text: "₱950,000" },
    { amount: 999_999.6, text: "₱1 million" },
    { amount: 1234.56, text: "₱1,235" },
    { amount: 0, text: "₱0" },
    { amount: -12_400_000, text: "\u2212₱12.4 million" },
  ])("writes $amount as $text", ({ amount, text }) => {
    expect(formatPesos(amount)).toBe(text);
  });
});

describe("formatPesosExact", () => {
  it.each([
    { amount: 12400000.5, text: "₱12,400,000.50" },
    { amount: 0, text: "₱0.00" },
    { amount: -5, text: "\u2212₱5.00" },
  ])("writes $amount as $text", ({ amount, text }) => {
    expect(formatPesosExact(amount)).toBe(text);
  });
});

describe("formatPercent", () => {
  it.each([
    { share: 0.456, text: "46%" },
    { share: 1, text: "100%" },
    { share: 0, text: "0%" },
    { share: 0.004, text: "under 1%" },
    { share: 0.006, text: "1%" },
    { share: 0.994, text: "99%" },
    { share: 0.996, text: "over 99%" },
    { share: 1.001, text: "over 100%" },
    { share: 1.004, text: "over 100%" },
    { share: 1.006, text: "101%" },
    { share: 1.3, text: "130%" },
  ])("writes the share $share as $text", ({ share, text }) => {
    expect(formatPercent(share)).toBe(text);
  });
});

describe("formatCount", () => {
  it.each([
    { count: 0, text: "0" },
    { count: 999, text: "999" },
    { count: 1234567, text: "1,234,567" },
  ])("writes $count as $text", ({ count, text }) => {
    expect(formatCount(count)).toBe(text);
  });
});
