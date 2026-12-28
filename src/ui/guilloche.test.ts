import { expect, test } from "vitest";

import { bandPath, bandsOf } from "./guilloche";

const ID = "201056f112fe3c6dab0fc53189f5a5b07faf51e80ba3fc3fe3cf8e8c5fed70c3";
const draw = (id: string) => bandsOf(id).map((band) => bandPath(band, "small"));

test("the same sale always draws the same seal", () => {
  expect(draw(ID)).toEqual(draw(ID));
});

test("a different sale draws a different seal", () => {
  expect(draw(ID.replace("20", "21"))).not.toEqual(draw(ID));
});

test.each(["0".repeat(64), "f".repeat(64), ID])("%s stays in its box and off its middle", (id) => {
  for (const band of bandsOf(id)) {
    const numbers = bandPath(band, "large").match(/-?\d+\.\d+/g)!.map(Number);
    const radii = numbers.flatMap((x, at) => (at % 2 ? [] : Math.hypot(x, numbers[at + 1]!)));
    expect(Math.max(...radii)).toBeLessThanOrEqual(100);
    expect(Math.min(...radii)).toBeGreaterThan(38);
  }
});

test("a seal uses three different inks", () => {
  expect(new Set(bandsOf(ID).map((band) => band.ink)).size).toBe(3);
});

test("refuses anything that is not a hash", () => {
  expect(() => bandsOf("not a hash")).toThrow("64 hex digits");
});
