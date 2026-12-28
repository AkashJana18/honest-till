import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

import { RECORD } from "./record";

test("the home page and the README show the same evidence", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  expect(RECORD).toHaveLength(9);
  for (const { attempt, reason, hash } of RECORD) {
    const row = readme.split("\n").find((line) => line.includes(hash))?.toLowerCase();
    expect(row).toContain(attempt.toLowerCase());
    expect(row).toContain(reason.toLowerCase());
  }
});
