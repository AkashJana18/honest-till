import { expect, test } from "vitest";

import { TillError, explain } from "./errors";

test.each([
  ["Failed to fetch", "Could not reach the network. Try again."],
  ["fetch failed", "Could not reach the network. Try again."],
  ["Load failed", "Could not reach the network. Try again."],
  ["User declined access", "You cancelled the request."],
  ["HostError: Error(Contract, #10)\nEvent log", "There is not enough money in this wallet."],
  ["Account not found: GABC", "This wallet does not exist on the test network yet."],
])("explains %j", (raw, sentence) => {
  expect(explain(new Error(raw))).toBe(sentence);
});

test.each([
  "The test network has no USDC for sale right now.",
  "The network did not take the attempt: TRY_AGAIN_LATER",
  "Enter an amount, such as 4.50.",
])("keeps the app's own message %j", (message) => {
  expect(explain(new Error(message))).toBe(message);
});

test("keeps the contract's own words", () => {
  expect(explain(new TillError("No such sale was ever paid at this till."))).toBe(
    "No such sale was ever paid at this till.",
  );
});
