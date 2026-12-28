//! Sets up a complete little shop on the test network, so there is something to try.
import { allowCurrency, buyUsdc, fund, usdcPrice } from "./accounts";
import { USDC, XLM } from "./network";
import { toHex } from "./hex";
import { newQuote } from "./quote";
import { openShop, send, tillAs } from "./till";
import type { Wallet } from "./wallet";

const DAY = 86_400;
const UNIT = 10_000_000n;

export const DEMO = {
  shopName: "Corner Shop",
  cashierName: "Ana",
  refundWindowSeconds: 7 * DAY,
  dailyRefundCap: 50n * UNIT,
  /** Larger than the cap, so that the cap is what stops a full refund. */
  firstSale: 60n * UNIT,
  /** XLM for the cashier's network fees. */
  feeMoney: 5n * UNIT,
};

export interface DemoShop {
  tillId: string;
  /** "USDC", or "XLM" on days when the test network has no USDC for sale. */
  currency: string;
  /** Links to what happened, in order. */
  steps: { label: string; hash: string }[];
  /** The id of a paid sale nobody has refunded. */
  saleId: string;
}

export interface Cast {
  owner: Wallet;
  cashier: Wallet;
  customer: Wallet;
}

/** Opens a shop, hires a cashier and makes one sale. Takes about half a minute. */
export async function openDemoShop(
  { owner, cashier, customer }: Cast,
  onStep: (label: string) => void = () => {},
): Promise<DemoShop> {
  const steps: DemoShop["steps"] = [];
  const done = (label: string, hash: string) => steps.push({ label, hash });

  onStep("Creating practice wallets");
  const [price] = await Promise.all([
    usdcPrice("200"),
    fund(owner.address),
    fund(customer.address),
  ]);
  const currency = price === null ? XLM : USDC;

  onStep("Opening the shop");
  const [shop] = await Promise.all([
    openShop(owner, {
      shopName: DEMO.shopName,
      currency,
      refundWindowSeconds: DEMO.refundWindowSeconds,
    }),
    price === null ? undefined : buyUsdc(customer, "200", price),
  ]);
  const tillId = shop.value;
  done("Owner opens the shop", shop.hash);

  onStep(`Hiring ${DEMO.cashierName}`);
  const hired = await send(
    tillAs(owner, tillId).hire({
      cashier: cashier.address,
      name: DEMO.cashierName,
      daily_refund_cap: DEMO.dailyRefundCap,
      fee_money: DEMO.feeMoney,
    }),
  );
  done(`Owner hires ${DEMO.cashierName}`, hired.hash);

  onStep("Starting the first shift");
  const [shift] = await Promise.all([
    send(tillAs(cashier, tillId).open_shift({ cashier: cashier.address })),
    allowCurrency(owner, currency),
  ]);
  done(`${DEMO.cashierName} starts a shift`, shift.hash);

  onStep("Making the first sale");
  const quote = newQuote(cashier.address, DEMO.firstSale);
  const sale = await send(tillAs(customer, tillId).pay({ payer: customer.address, quote }));
  done("A customer pays 60.00", sale.hash);

  return { tillId, currency: currency.getCode(), steps, saleId: toHex(sale.value) };
}
