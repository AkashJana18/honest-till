//! Plays a day at a brand new shop on Stellar testnet: honest work, then thefts, then the
//! closing report. Every line is a transaction anyone can open. Exits with 1 if any theft
//! gets through or any number is off.
import { Keypair } from "@stellar/stellar-sdk";

import { DEMO, openDemoShop } from "../src/chain/demo";
import { force, type Refusal } from "../src/chain/force";
import { formatAmount } from "../src/chain/money";
import { contractUrl, txUrl } from "../src/chain/network";
import { newQuote } from "../src/chain/quote";
import { readTill, saleIdBytes, send, tillAs } from "../src/chain/till";
import { THEFTS, refund, type Scene } from "../src/chain/thefts";
import { keyWallet, type Wallet } from "../src/chain/wallet";

const UNIT = 10_000_000n;
let failures = 0;

function report(ok: boolean, label: string, detail = "") {
  if (!ok) failures += 1;
  console.log(`  ${ok ? "ok  " : "FAIL"}  ${label.padEnd(36)} ${detail}`);
}

async function blocked(title: string, expected: string, attempt: () => Promise<Refusal>) {
  try {
    const { reason, hash } = await attempt();
    report(reason === expected, title, `${reason.padEnd(22)} ${txUrl(hash)}`);
  } catch (error) {
    report(false, title, error instanceof Error ? error.message : String(error));
  }
}

const someone = () => keyWallet(Keypair.random());
const [owner, ana, ben, customer] = [someone(), someone(), someone(), someone()];

console.log("\nAn honest day");
const shop = await openDemoShop({ owner, cashier: ana, customer });
for (const { label, hash } of shop.steps) report(true, label, txUrl(hash));
const { tillId } = shop;

const quote = newQuote(ana.address, 12n * UNIT);
const [hired, sale] = await Promise.all([
  send(
    tillAs(owner, tillId).hire({
      cashier: ben.address,
      name: "Ben",
      daily_refund_cap: 20n * UNIT,
      fee_money: DEMO.feeMoney,
    }),
  ),
  send(tillAs(customer, tillId).pay({ payer: customer.address, quote })),
]);
report(true, "Owner hires Ben", txUrl(hired.hash));
report(true, "A customer pays 12.00", txUrl(sale.hash));
const [, returned] = await Promise.all([
  send(tillAs(ben, tillId).open_shift({ cashier: ben.address })),
  send(tillAs(ana, tillId).refund({ by: ana.address, sale_id: sale.value, amount: 12n * UNIT })),
]);
report(true, "Ana refunds the 12.00", txUrl(returned.hash));

console.log("\nThefts, each recorded on the ledger as failed");
const scene = (thief: Wallet): Scene => ({
  tillId,
  owner: owner.address,
  thief,
  saleId: shop.saleId,
});
// Prepared while Ben still works here, to use after he is fired.
const benRefund = { by: ben.address, sale_id: saleIdBytes(shop.saleId), amount: UNIT };
const whileEmployed = await tillAs(ben, tillId).refund(benRefund);
const encode = (method: string, args: object) =>
  readTill(tillId).spec.funcArgsToScVals(method, args);

const half = Math.ceil(THEFTS.length / 2);
await Promise.all([
  (async () => {
    for (const theft of THEFTS.slice(0, half)) {
      await blocked(theft.title, theft.expected, () => theft.attempt(scene(ana)));
    }
    await blocked("Refund the same sale twice", "RefundExceedsSale", () =>
      refund(scene(ana), { sale_id: Buffer.from(sale.value), amount: UNIT }),
    );
  })(),
  (async () => {
    for (const theft of THEFTS.slice(half)) {
      await blocked(theft.title, theft.expected, () => theft.attempt(scene(ben)));
    }
    await send(tillAs(owner, tillId).remove({ cashier: ben.address }));
    await blocked("Refund after being fired", "NotStaff", () =>
      force(ben, { tillId, method: "refund", args: encode("refund", benRefund), like: whileEmployed }),
    );
  })(),
]);

console.log("\nClosing time");
const closing = await send(
  tillAs(ana, tillId).close_shift({ by: ana.address, cashier: ana.address }),
);
const { sales, taken, refunds, refunded } = closing.value;
const balance = (await readTill(tillId).balance()).result;
const summary = `${sales} sales, ${formatAmount(taken)} taken, ${refunds} refund, ${formatAmount(refunded)} given back`;
report(sales === 2 && taken === 72n * UNIT, "Ana's closing report", txUrl(closing.hash));
console.log(`        ${summary}`);
report(balance === taken - refunded, "The till holds exactly that", `${formatAmount(balance)} ${shop.currency}`);
const withdrawn = await send(tillAs(owner, tillId).withdraw({ to: owner.address, amount: balance }));
report(true, "Owner withdraws it", txUrl(withdrawn.hash));

console.log(`\nThe till: ${contractUrl(tillId)}`);
console.log(failures === 0 ? "Everything held.\n" : `${failures} checks failed.\n`);
process.exit(failures === 0 ? 0 : 1);
