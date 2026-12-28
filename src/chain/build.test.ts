import { hash } from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

import { TILL_WASM_HASH } from "./network";
import { toHex } from "./hex";

test("the app deploys the contract build in this repository", () => {
  expect(TILL_WASM_HASH).toBe(toHex(hash(readFileSync("public/honest_till.wasm"))));
});
