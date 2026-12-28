//! Ways a dishonest cashier might try to take money, each sent to the real network.
import { Buffer } from "buffer";

import { nativeToScVal } from "@stellar/stellar-sdk";

import { allowCurrency } from "./accounts";
import { force, saleKey, type Refusal } from "./force";
import { assetOf } from "./network";
import { getConfig, getRefundLeft, getSale, readTill, saleIdBytes, tillAs } from "./till";
import type { Wallet } from "./wallet";

/** What the thief has to work with. */
export interface Scene {
  tillId: string;
  owner: string;
  /** A cashier on staff, with a shift open. */
  thief: Wallet;
  /** A real sale that is not fully refunded. */
  saleId: string;
}

export interface Theft {
  title: string;
  /** Said by the thief. */
  plan: string;
  /** Why it cannot work, in the owner's words. */
  rule: string;
  /** What the ledger must record. */
  expected: string;
  attempt(scene: Scene): Promise<Refusal>;
}

const NOT_AUTHORIZED = "Auth InvalidAction";
const FORTUNE = 1_000_000n * 10_000_000n;

export const THEFTS: Theft[] = [
  {
    title: "Empty the till",
    plan: "Withdraw everything to my own wallet.",
    rule: "Only the owner's signature moves takings out.",
    expected: NOT_AUTHORIZED,
    async attempt({ tillId, thief }) {
      // Set up somewhere to put the money, so that only the till's rule can stop this.
      const currency = assetOf((await getConfig(tillId)).token);
      if (currency) await allowCurrency(thief, currency);
      const amount = (await readTill(tillId).balance()).result;
      const args = { to: thief.address, amount };
      const like = await tillAs(thief, tillId).withdraw(args);
      return attemptCall(tillId, thief, "withdraw", args, like);
    },
  },
  {
    title: "Refund a sale that never happened",
    plan: "Invent a sale and refund it.",
    rule: "A refund needs a sale the till was really paid for.",
    expected: "SaleNotFound",
    async attempt(scene) {
      const invented = crypto.getRandomValues(new Uint8Array(32));
      return refund(scene, { sale_id: Buffer.from(invented) });
    },
  },
  {
    title: "Send a refund to a friend",
    plan: "Refund a real sale, but to my friend's wallet.",
    rule: "A refund has no destination to fill in. It goes to whoever paid.",
    expected: "WasmVm UnexpectedSize",
    async attempt(scene) {
      const friend = nativeToScVal(scene.thief.address, { type: "address" });
      return refund(scene, { extra: [friend] });
    },
  },
  {
    title: "Refund more than was paid",
    plan: "Refund the sale, plus a little for me.",
    rule: "Refunds on a sale never add up to more than its price.",
    expected: "RefundExceedsSale",
    async attempt(scene) {
      const sale = await getSale(scene.tillId, scene.saleId);
      return refund(scene, { amount: sale!.amount - sale!.refunded + 1n });
    },
  },
  {
    title: "Go past the daily limit",
    plan: "Keep refunding my accomplice's purchases all day.",
    rule: "The owner sets how much a cashier may refund per day.",
    expected: "DailyCapReached",
    async attempt(scene) {
      const left = await getRefundLeft(scene.tillId, scene.thief.address);
      return refund(scene, { amount: left + 1n });
    },
  },
  {
    title: "Raise my own limit",
    plan: "Give myself a limit of a million.",
    rule: "Only the owner's signature changes a limit.",
    expected: NOT_AUTHORIZED,
    async attempt({ tillId, thief }) {
      const args = { cashier: thief.address, name: "Me", daily_refund_cap: FORTUNE, fee_money: 0n };
      const like = await tillAs(thief, tillId).hire(args);
      return attemptCall(tillId, thief, "hire", args, like);
    },
  },
  {
    title: "Pretend to be the owner",
    plan: "Refund in the owner's name, who has no limit.",
    rule: "Naming the owner is not enough. The owner has to sign.",
    expected: NOT_AUTHORIZED,
    async attempt({ tillId, thief, owner, saleId }) {
      const args = { by: owner, sale_id: saleIdBytes(saleId), amount: 1n };
      const like = await tillAs(thief, tillId).refund(args);
      return attemptCall(tillId, thief, "refund", args, like);
    },
  },
];

/** Attempts a cashier refund that differs from an allowed one only in the given fields. */
export async function refund(
  { tillId, thief, saleId }: Scene,
  change: { sale_id?: Buffer; amount?: bigint; extra?: ReturnType<typeof nativeToScVal>[] },
): Promise<Refusal> {
  const allowed = { by: thief.address, sale_id: saleIdBytes(saleId), amount: 1n };
  const like = await tillAs(thief, tillId).refund(allowed);
  const args = {
    by: thief.address,
    sale_id: change.sale_id ?? allowed.sale_id,
    amount: change.amount ?? allowed.amount,
  };
  return force(thief, {
    tillId,
    method: "refund",
    args: [...readTill(tillId).spec.funcArgsToScVals("refund", args), ...(change.extra ?? [])],
    like,
    alsoReads: change.sale_id ? [saleKey(tillId, change.sale_id)] : [],
  });
}

function attemptCall(
  tillId: string,
  thief: Wallet,
  method: string,
  args: object,
  like: Parameters<typeof force>[1]["like"],
): Promise<Refusal> {
  const encoded = readTill(tillId).spec.funcArgsToScVals(method, args);
  return force(thief, { tillId, method, args: encoded, like });
}
