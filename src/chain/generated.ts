// Generated from the contract by `npm run contract`. Do not edit.
// @ts-nocheck
import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}





export interface Sale {
  amount: i128;
  cashier: string;
  paid_at: u64;
  /**
 * Who paid. Refunds go here and nowhere else.
 */
payer: string;
  refunded: i128;
  shift: u32;
}

export const Errors = {
  /**
   * The amount must be greater than zero.
   */
  1: {message:"InvalidAmount"},
  /**
   * A setting is outside the allowed range.
   */
  2: {message:"InvalidConfig"},
  /**
   * This address is not on the shop's staff.
   */
  3: {message:"NotStaff"},
  /**
   * The owner cannot also be a cashier; the two roles check each other.
   */
  4: {message:"OwnerCannotBeCashier"},
  /**
   * The shop already has the maximum number of cashiers.
   */
  5: {message:"TooManyCashiers"},
  /**
   * The cashier already has a shift open.
   */
  6: {message:"ShiftAlreadyOpen"},
  /**
   * The cashier has no shift open.
   */
  7: {message:"NoOpenShift"},
  /**
   * The quote ran out before it was paid.
   */
  8: {message:"QuoteExpired"},
  /**
   * This quote was already paid.
   */
  9: {message:"AlreadyPaid"},
  /**
   * No such sale was ever paid at this till.
   */
  10: {message:"SaleNotFound"},
  /**
   * The refund is larger than what is left of the sale.
   */
  11: {message:"RefundExceedsSale"},
  /**
   * The sale is too old for a cashier to refund. The owner still can.
   */
  12: {message:"RefundWindowClosed"},
  /**
   * The refund would take the cashier past today's cap. The owner still can.
   */
  13: {message:"DailyCapReached"},
  /**
   * A cashier cannot refund a sale they paid for themselves.
   */
  14: {message:"CannotRefundOwnPurchase"},
  /**
   * The till does not hold enough money for this.
   */
  15: {message:"TillTooLow"}
}


/**
 * What the cashier asks the customer to pay. It travels in the QR code, not on chain.
 * `sale_id` is its hash, so changing any field makes it a different sale.
 */
export interface Quote {
  amount: i128;
  cashier: string;
  /**
 * Unix time after which the quote can no longer be paid.
 */
expires_at: u64;
  /**
 * Random, so two sales of the same amount stay distinct.
 */
nonce: u64;
}


/**
 * One cashier's session, and the closing report once `closed_at` is set. Every number is
 * added up by the contract as money moves; no function edits them.
 */
export interface Shift {
  cashier: string;
  closed_at: Option<u64>;
  /**
 * Copied from the staff list, so the report still says who after they leave.
 */
name: string;
  opened_at: u64;
  refunded: i128;
  refunds: u32;
  sales: u32;
  taken: i128;
}


/**
 * The shop's rules. Set when the till is deployed; only `owner` can change afterwards.
 */
export interface Config {
  /**
 * When the shop's day begins, in seconds after midnight UTC. Refund caps reset then.
 */
day_starts: u32;
  owner: string;
  /**
 * How long after a sale a cashier may still refund it, in seconds.
 */
refund_window: u64;
  shop_name: string;
  /**
 * The one currency this till accepts, as a token contract address. An asset that
 * merely calls itself "USDC" has a different address, so it can never be paid in.
 */
token: string;
}


/**
 * A person working the till. The entry existing is what makes them staff.
 */
export interface Cashier {
  daily_refund_cap: i128;
  /**
 * The shop day that `refunded_today` belongs to.
 */
day: u64;
  name: string;
  open_shift: Option<u32>;
  refunded_today: i128;
}









export interface Client {
  /**
   * Construct and simulate a pay transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Pays a quote and returns the sale's id.
   * 
   * The quote needs no cashier signature: paying can only add money to the till, and
   * the till screen waits for the id of the exact quote it showed.
   */
  pay: ({payer, quote}: {payer: string, quote: Quote}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Buffer>>>

  /**
   * Construct and simulate a hire transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Puts a cashier on staff, or changes the name and cap of one who already is.
   * 
   * `fee_money` is XLM, in stroops, sent from the owner to the cashier for network fees.
   * If the cashier's account does not exist yet, this creates it (CAP-73), so a new phone
   * is ready to work after this one call.
   */
  hire: ({cashier, name, daily_refund_cap, fee_money}: {cashier: string, name: string, daily_refund_cap: i128, fee_money: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a sale transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  sale: ({sale_id}: {sale_id: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Sale>>>

  /**
   * Construct and simulate a shift transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  shift: ({id}: {id: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Shift>>>

  /**
   * Construct and simulate a staff transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Everyone currently on staff.
   */
  staff: (options?: MethodOptions) => Promise<AssembledTransaction<Array<string>>>

  /**
   * Construct and simulate a config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  config: (options?: MethodOptions) => Promise<AssembledTransaction<Config>>

  /**
   * Construct and simulate a refund transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Gives back all or part of a sale, to the wallet that paid it.
   * 
   * The caller cannot name a destination. The owner is only limited by what was paid;
   * a cashier is also limited by the refund window and their daily cap.
   */
  refund: ({by, sale_id, amount}: {by: string, sale_id: Buffer, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a remove transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Takes a cashier off staff at once, closing their shift if one is open.
   */
  remove: ({cashier}: {cashier: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a balance transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * What the till holds now.
   */
  balance: (options?: MethodOptions) => Promise<AssembledTransaction<i128>>

  /**
   * Construct and simulate a cashier transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  cashier: ({cashier}: {cashier: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Cashier>>>

  /**
   * Construct and simulate a sale_id transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * The id a quote will have once paid: the SHA-256 of its XDR encoding.
   */
  sale_id: ({quote}: {quote: Quote}, options?: MethodOptions) => Promise<AssembledTransaction<Buffer>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Moves takings out of the till.
   */
  withdraw: ({to, amount}: {to: string, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a open_shift transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Starts a shift and returns its number. A till only takes payments during a shift.
   */
  open_shift: ({cashier}: {cashier: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a close_shift transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Ends a cashier's shift and returns the closing report. The cashier or the owner may.
   */
  close_shift: ({by, cashier}: {by: string, cashier: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Shift>>>

  /**
   * Construct and simulate a refund_left transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * How much this cashier can still refund today.
   */
  refund_left: ({cashier}: {cashier: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a shift_count transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Shifts are numbered from 1 to this, with no gaps.
   */
  shift_count: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a change_owner transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Hands the shop to a new owner. Both sign, so it cannot go to a mistyped address.
   */
  change_owner: ({new_owner}: {new_owner: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {owner, shop_name, token, refund_window, day_starts}: {owner: string, shop_name: string, token: string, refund_window: u64, day_starts: u32},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({owner, shop_name, token, refund_window, day_starts}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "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",
        "AAAAAAAAAFFTdGFydHMgYSBzaGlmdCBhbmQgcmV0dXJucyBpdHMgbnVtYmVyLiBBIHRpbGwgb25seSB0YWtlcyBwYXltZW50cyBkdXJpbmcgYSBzaGlmdC4AAAAAAAAKb3Blbl9zaGlmdAAAAAAAAQAAAAAAAAAHY2FzaGllcgAAAAATAAAAAQAAA+kAAAAEAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAFRFbmRzIGEgY2FzaGllcidzIHNoaWZ0IGFuZCByZXR1cm5zIHRoZSBjbG9zaW5nIHJlcG9ydC4gVGhlIGNhc2hpZXIgb3IgdGhlIG93bmVyIG1heS4AAAALY2xvc2Vfc2hpZnQAAAAAAgAAAAAAAAACYnkAAAAAABMAAAAAAAAAB2Nhc2hpZXIAAAAAEwAAAAEAAAPpAAAH0AAAAAVTaGlmdAAAAAAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAC1Ib3cgbXVjaCB0aGlzIGNhc2hpZXIgY2FuIHN0aWxsIHJlZnVuZCB0b2RheS4AAAAAAAALcmVmdW5kX2xlZnQAAAAAAQAAAAAAAAAHY2FzaGllcgAAAAATAAAAAQAAA+kAAAALAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAADFTaGlmdHMgYXJlIG51bWJlcmVkIGZyb20gMSB0byB0aGlzLCB3aXRoIG5vIGdhcHMuAAAAAAAAC3NoaWZ0X2NvdW50AAAAAAAAAAABAAAABA==",
        "AAAAAAAAAFBIYW5kcyB0aGUgc2hvcCB0byBhIG5ldyBvd25lci4gQm90aCBzaWduLCBzbyBpdCBjYW5ub3QgZ28gdG8gYSBtaXN0eXBlZCBhZGRyZXNzLgAAAAxjaGFuZ2Vfb3duZXIAAAABAAAAAAAAAAluZXdfb3duZXIAAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAUAAAAAAAAABW93bmVyAAAAAAAAEwAAAAAAAAAJc2hvcF9uYW1lAAAAAAAAEAAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAA1yZWZ1bmRfd2luZG93AAAAAAAABgAAAAAAAAAKZGF5X3N0YXJ0cwAAAAAABAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAQAAAAAAAAAAAAAABFNhbGUAAAAGAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAB2Nhc2hpZXIAAAAAEwAAAAAAAAAHcGFpZF9hdAAAAAAGAAAAK1dobyBwYWlkLiBSZWZ1bmRzIGdvIGhlcmUgYW5kIG5vd2hlcmUgZWxzZS4AAAAABXBheWVyAAAAAAAAEwAAAAAAAAAIcmVmdW5kZWQAAAALAAAAAAAAAAVzaGlmdAAAAAAAAAQ=",
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAADwAAACVUaGUgYW1vdW50IG11c3QgYmUgZ3JlYXRlciB0aGFuIHplcm8uAAAAAAAADUludmFsaWRBbW91bnQAAAAAAAABAAAAJ0Egc2V0dGluZyBpcyBvdXRzaWRlIHRoZSBhbGxvd2VkIHJhbmdlLgAAAAANSW52YWxpZENvbmZpZwAAAAAAAAIAAAAoVGhpcyBhZGRyZXNzIGlzIG5vdCBvbiB0aGUgc2hvcCdzIHN0YWZmLgAAAAhOb3RTdGFmZgAAAAMAAABDVGhlIG93bmVyIGNhbm5vdCBhbHNvIGJlIGEgY2FzaGllcjsgdGhlIHR3byByb2xlcyBjaGVjayBlYWNoIG90aGVyLgAAAAAUT3duZXJDYW5ub3RCZUNhc2hpZXIAAAAEAAAANFRoZSBzaG9wIGFscmVhZHkgaGFzIHRoZSBtYXhpbXVtIG51bWJlciBvZiBjYXNoaWVycy4AAAAPVG9vTWFueUNhc2hpZXJzAAAAAAUAAAAlVGhlIGNhc2hpZXIgYWxyZWFkeSBoYXMgYSBzaGlmdCBvcGVuLgAAAAAAABBTaGlmdEFscmVhZHlPcGVuAAAABgAAAB5UaGUgY2FzaGllciBoYXMgbm8gc2hpZnQgb3Blbi4AAAAAAAtOb09wZW5TaGlmdAAAAAAHAAAAJVRoZSBxdW90ZSByYW4gb3V0IGJlZm9yZSBpdCB3YXMgcGFpZC4AAAAAAAAMUXVvdGVFeHBpcmVkAAAACAAAABxUaGlzIHF1b3RlIHdhcyBhbHJlYWR5IHBhaWQuAAAAC0FscmVhZHlQYWlkAAAAAAkAAAAoTm8gc3VjaCBzYWxlIHdhcyBldmVyIHBhaWQgYXQgdGhpcyB0aWxsLgAAAAxTYWxlTm90Rm91bmQAAAAKAAAAM1RoZSByZWZ1bmQgaXMgbGFyZ2VyIHRoYW4gd2hhdCBpcyBsZWZ0IG9mIHRoZSBzYWxlLgAAAAARUmVmdW5kRXhjZWVkc1NhbGUAAAAAAAALAAAAQVRoZSBzYWxlIGlzIHRvbyBvbGQgZm9yIGEgY2FzaGllciB0byByZWZ1bmQuIFRoZSBvd25lciBzdGlsbCBjYW4uAAAAAAAAElJlZnVuZFdpbmRvd0Nsb3NlZAAAAAAADAAAAEhUaGUgcmVmdW5kIHdvdWxkIHRha2UgdGhlIGNhc2hpZXIgcGFzdCB0b2RheSdzIGNhcC4gVGhlIG93bmVyIHN0aWxsIGNhbi4AAAAPRGFpbHlDYXBSZWFjaGVkAAAAAA0AAAA4QSBjYXNoaWVyIGNhbm5vdCByZWZ1bmQgYSBzYWxlIHRoZXkgcGFpZCBmb3IgdGhlbXNlbHZlcy4AAAAXQ2Fubm90UmVmdW5kT3duUHVyY2hhc2UAAAAADgAAAC1UaGUgdGlsbCBkb2VzIG5vdCBob2xkIGVub3VnaCBtb25leSBmb3IgdGhpcy4AAAAAAAAKVGlsbFRvb0xvdwAAAAAADw==",
        "AAAAAQAAAJtXaGF0IHRoZSBjYXNoaWVyIGFza3MgdGhlIGN1c3RvbWVyIHRvIHBheS4gSXQgdHJhdmVscyBpbiB0aGUgUVIgY29kZSwgbm90IG9uIGNoYWluLgpgc2FsZV9pZGAgaXMgaXRzIGhhc2gsIHNvIGNoYW5naW5nIGFueSBmaWVsZCBtYWtlcyBpdCBhIGRpZmZlcmVudCBzYWxlLgAAAAAAAAAABVF1b3RlAAAAAAAABAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAdjYXNoaWVyAAAAABMAAAA2VW5peCB0aW1lIGFmdGVyIHdoaWNoIHRoZSBxdW90ZSBjYW4gbm8gbG9uZ2VyIGJlIHBhaWQuAAAAAAAKZXhwaXJlc19hdAAAAAAABgAAADZSYW5kb20sIHNvIHR3byBzYWxlcyBvZiB0aGUgc2FtZSBhbW91bnQgc3RheSBkaXN0aW5jdC4AAAAAAAVub25jZQAAAAAAAAY=",
        "AAAAAQAAAJdPbmUgY2FzaGllcidzIHNlc3Npb24sIGFuZCB0aGUgY2xvc2luZyByZXBvcnQgb25jZSBgY2xvc2VkX2F0YCBpcyBzZXQuIEV2ZXJ5IG51bWJlciBpcwphZGRlZCB1cCBieSB0aGUgY29udHJhY3QgYXMgbW9uZXkgbW92ZXM7IG5vIGZ1bmN0aW9uIGVkaXRzIHRoZW0uAAAAAAAAAAAFU2hpZnQAAAAAAAAIAAAAAAAAAAdjYXNoaWVyAAAAABMAAAAAAAAACWNsb3NlZF9hdAAAAAAAA+gAAAAGAAAASkNvcGllZCBmcm9tIHRoZSBzdGFmZiBsaXN0LCBzbyB0aGUgcmVwb3J0IHN0aWxsIHNheXMgd2hvIGFmdGVyIHRoZXkgbGVhdmUuAAAAAAAEbmFtZQAAABAAAAAAAAAACW9wZW5lZF9hdAAAAAAAAAYAAAAAAAAACHJlZnVuZGVkAAAACwAAAAAAAAAHcmVmdW5kcwAAAAAEAAAAAAAAAAVzYWxlcwAAAAAAAAQAAAAAAAAABXRha2VuAAAAAAAACw==",
        "AAAAAQAAAFRUaGUgc2hvcCdzIHJ1bGVzLiBTZXQgd2hlbiB0aGUgdGlsbCBpcyBkZXBsb3llZDsgb25seSBgb3duZXJgIGNhbiBjaGFuZ2UgYWZ0ZXJ3YXJkcy4AAAAAAAAABkNvbmZpZwAAAAAABQAAAFJXaGVuIHRoZSBzaG9wJ3MgZGF5IGJlZ2lucywgaW4gc2Vjb25kcyBhZnRlciBtaWRuaWdodCBVVEMuIFJlZnVuZCBjYXBzIHJlc2V0IHRoZW4uAAAAAAAKZGF5X3N0YXJ0cwAAAAAABAAAAAAAAAAFb3duZXIAAAAAAAATAAAAQEhvdyBsb25nIGFmdGVyIGEgc2FsZSBhIGNhc2hpZXIgbWF5IHN0aWxsIHJlZnVuZCBpdCwgaW4gc2Vjb25kcy4AAAANcmVmdW5kX3dpbmRvdwAAAAAAAAYAAAAAAAAACXNob3BfbmFtZQAAAAAAABAAAACeVGhlIG9uZSBjdXJyZW5jeSB0aGlzIHRpbGwgYWNjZXB0cywgYXMgYSB0b2tlbiBjb250cmFjdCBhZGRyZXNzLiBBbiBhc3NldCB0aGF0Cm1lcmVseSBjYWxscyBpdHNlbGYgIlVTREMiIGhhcyBhIGRpZmZlcmVudCBhZGRyZXNzLCBzbyBpdCBjYW4gbmV2ZXIgYmUgcGFpZCBpbi4AAAAAAAV0b2tlbgAAAAAAABM=",
        "AAAAAQAAAEdBIHBlcnNvbiB3b3JraW5nIHRoZSB0aWxsLiBUaGUgZW50cnkgZXhpc3RpbmcgaXMgd2hhdCBtYWtlcyB0aGVtIHN0YWZmLgAAAAAAAAAAB0Nhc2hpZXIAAAAABQAAAAAAAAAQZGFpbHlfcmVmdW5kX2NhcAAAAAsAAAAuVGhlIHNob3AgZGF5IHRoYXQgYHJlZnVuZGVkX3RvZGF5YCBiZWxvbmdzIHRvLgAAAAAAA2RheQAAAAAGAAAAAAAAAARuYW1lAAAAEAAAAAAAAAAKb3Blbl9zaGlmdAAAAAAD6AAAAAQAAAAAAAAADnJlZnVuZGVkX3RvZGF5AAAAAAAL",
        "AAAABQAAAAAAAAAAAAAACFNhbGVQYWlkAAAAAQAAAAlzYWxlX3BhaWQAAAAAAAAFAAAAAAAAAAdjYXNoaWVyAAAAABMAAAABAAAAAAAAAAdzYWxlX2lkAAAAA+4AAAAgAAAAAQAAAAAAAAAFcGF5ZXIAAAAAAAATAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAAFc2hpZnQAAAAAAAAEAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACVdpdGhkcmF3bgAAAAAAAAEAAAAJd2l0aGRyYXduAAAAAAAAAgAAAAAAAAACdG8AAAAAABMAAAABAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==",
        "AAAABQAAAExUaGUgY2xvc2luZyByZXBvcnQsIHB1Ymxpc2hlZCBzbyBpdCBzdGF5cyByZWFkYWJsZSBvdXRzaWRlIGNvbnRyYWN0IHN0b3JhZ2UuAAAAAAAAAAtTaGlmdENsb3NlZAAAAAABAAAADHNoaWZ0X2Nsb3NlZAAAAAcAAAAAAAAAB2Nhc2hpZXIAAAAAEwAAAAEAAAAAAAAABXNoaWZ0AAAAAAAABAAAAAAAAAAAAAAACWNsb3NlZF9ieQAAAAAAABMAAAAAAAAAAAAAAAVzYWxlcwAAAAAAAAQAAAAAAAAAAAAAAAV0YWtlbgAAAAAAAAsAAAAAAAAAAAAAAAdyZWZ1bmRzAAAAAAQAAAAAAAAAAAAAAAhyZWZ1bmRlZAAAAAsAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC1NoaWZ0T3BlbmVkAAAAAAEAAAAMc2hpZnRfb3BlbmVkAAAAAgAAAAAAAAAHY2FzaGllcgAAAAATAAAAAQAAAAAAAAAFc2hpZnQAAAAAAAAEAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADENhc2hpZXJIaXJlZAAAAAEAAAANY2FzaGllcl9oaXJlZAAAAAAAAAIAAAAAAAAAB2Nhc2hpZXIAAAAAEwAAAAEAAAAAAAAAEGRhaWx5X3JlZnVuZF9jYXAAAAALAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADE93bmVyQ2hhbmdlZAAAAAEAAAANb3duZXJfY2hhbmdlZAAAAAAAAAIAAAAAAAAACW9sZF9vd25lcgAAAAAAABMAAAABAAAAAAAAAAluZXdfb3duZXIAAAAAAAATAAAAAQAAAAI=",
        "AAAABQAAAAAAAAAAAAAADFNhbGVSZWZ1bmRlZAAAAAEAAAANc2FsZV9yZWZ1bmRlZAAAAAAAAAQAAAApVGhlIGNhc2hpZXIgb3Igb3duZXIgd2hvIGdhdmUgdGhlIHJlZnVuZC4AAAAAAAACYnkAAAAAABMAAAABAAAAAAAAAAdzYWxlX2lkAAAAA+4AAAAgAAAAAQAAAAAAAAAFcGF5ZXIAAAAAAAATAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADkNhc2hpZXJSZW1vdmVkAAAAAAABAAAAD2Nhc2hpZXJfcmVtb3ZlZAAAAAABAAAAAAAAAAdjYXNoaWVyAAAAABMAAAABAAAAAg==" ]),
      options
    )
  }
  public readonly fromJSON = {
    pay: this.txFromJSON<Result<Buffer>>,
        hire: this.txFromJSON<Result<void>>,
        sale: this.txFromJSON<Option<Sale>>,
        shift: this.txFromJSON<Option<Shift>>,
        staff: this.txFromJSON<Array<string>>,
        config: this.txFromJSON<Config>,
        refund: this.txFromJSON<Result<void>>,
        remove: this.txFromJSON<Result<void>>,
        balance: this.txFromJSON<i128>,
        cashier: this.txFromJSON<Option<Cashier>>,
        sale_id: this.txFromJSON<Buffer>,
        withdraw: this.txFromJSON<Result<void>>,
        open_shift: this.txFromJSON<Result<u32>>,
        close_shift: this.txFromJSON<Result<Shift>>,
        refund_left: this.txFromJSON<Result<i128>>,
        shift_count: this.txFromJSON<u32>,
        change_owner: this.txFromJSON<Result<void>>
  }
}