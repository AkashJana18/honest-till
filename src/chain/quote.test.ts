import { expect, test } from "vitest";

import { USDC, tokenOf } from "./network";
import { decodeQuote, encodeQuote, newQuote, saleIdOf, type Quote } from "./quote";

const CASHIER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const ANY_CONTRACT = tokenOf(USDC);
const quote: Quote = {
  amount: 120_000_000n,
  cashier: CASHIER,
  expires_at: 1_798_006_200n,
  nonce: 2n ** 64n - 1n,
};

test("computes the same sale id as the contract", () => {
  // The contract's own test, the_app_and_the_contract_agree_on_sale_ids, has this value too.
  expect(saleIdOf(ANY_CONTRACT, quote)).toBe(
    "99ff6668e5e81dca0a5760aea53cc482f7397bd1a4351f6c5265158300e64667",
  );
});

test("a changed price is a different sale", () => {
  expect(saleIdOf(ANY_CONTRACT, { ...quote, amount: 1n })).not.toBe(saleIdOf(ANY_CONTRACT, quote));
});

test("two sales of the same price are different sales", () => {
  const [first, second] = [newQuote(CASHIER, 5n), newQuote(CASHIER, 5n)];
  expect(saleIdOf(ANY_CONTRACT, first)).not.toBe(saleIdOf(ANY_CONTRACT, second));
});

test("a payment link carries the whole quote", () => {
  expect(decodeQuote(new URLSearchParams(encodeQuote(quote)))).toEqual(quote);
});

test.each(["amount", "cashier", "expires", "nonce"])("a link without its %s is refused", (field) => {
  const params = new URLSearchParams(encodeQuote(quote));
  params.delete(field);
  expect(decodeQuote(params)).toBeNull();
});

test.each([
  ["amount", "0"],
  ["amount", "-5"],
  ["amount", "1.5"],
  ["cashier", "not-an-address"],
])("a link with %s=%s is refused", (field, value) => {
  const params = new URLSearchParams(encodeQuote(quote));
  params.set(field, value);
  expect(decodeQuote(params)).toBeNull();
});
