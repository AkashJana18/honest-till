import { hash } from "@stellar/stellar-sdk";

import type { Quote } from "./generated";
import { toHex } from "./hex";
import { readTill } from "./till";

export type { Quote };

const VALID_FOR_SECONDS = 10 * 60;

export function newQuote(cashier: string, amount: bigint): Quote {
  return {
    amount,
    cashier,
    expires_at: BigInt(Math.floor(Date.now() / 1000) + VALID_FOR_SECONDS),
    nonce: crypto.getRandomValues(new BigUint64Array(1))[0]!,
  };
}

/** The id the contract will give this sale: the SHA-256 of the quote's XDR encoding. */
export function saleIdOf(tillId: string, quote: Quote): string {
  const [encoded] = readTill(tillId).spec.funcArgsToScVals("sale_id", { quote });
  return toHex(hash(encoded!.toXdr()));
}

/** The part of the payment link after `#/pay/<till>?`. */
export function encodeQuote(quote: Quote): string {
  return new URLSearchParams({
    amount: quote.amount.toString(),
    cashier: quote.cashier,
    expires: quote.expires_at.toString(),
    nonce: quote.nonce.toString(),
  }).toString();
}

/** Reads a payment link. Returns null if any field is missing or malformed. */
export function decodeQuote(params: URLSearchParams): Quote | null {
  const number = (name: string) => {
    const text = params.get(name) ?? "";
    return /^\d{1,30}$/.test(text) ? BigInt(text) : null;
  };
  const amount = number("amount");
  const expires_at = number("expires");
  const nonce = number("nonce");
  const cashier = params.get("cashier") ?? "";
  if (!amount || expires_at === null || nonce === null || !/^[GC][A-Z2-7]{55}$/.test(cashier)) {
    return null;
  }
  return { amount, cashier, expires_at, nonce };
}
