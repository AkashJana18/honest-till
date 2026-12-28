import { expect, test } from "vitest";

import { formatAmount, parseAmount } from "./money";

test.each([
  ["12.5", 125_000_000n],
  ["0.0000001", 1n],
  [" 60 ", 600_000_000n],
])("reads %j", (text, units) => {
  expect(parseAmount(text)).toBe(units);
});

test.each(["", "0", "-5", "1,000", "1e3", ".5", "1.", "0.00000001", "abc", "9".repeat(13)])(
  "refuses %j",
  (text) => {
    expect(parseAmount(text)).toBeNull();
  },
);

test.each([
  [0n, "0.00"],
  [125_000_000n, "12.50"],
  [1n, "0.0000001"],
  [-25_000_000n, "-2.50"],
  [12_345_678_900_000n, "1,234,567.89"],
])("shows %s", (units, text) => {
  expect(formatAmount(units)).toBe(text);
});
