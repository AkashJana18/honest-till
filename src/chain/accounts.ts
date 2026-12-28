//! Ordinary Stellar accounts: creating, funding and paying on the test network.
import { Horizon, Operation, TransactionBuilder, type Asset } from "@stellar/stellar-sdk";

import { FRIENDBOT_URL, MAX_FEE, PASSPHRASE, USDC, XLM, horizon } from "./network";
import type { Wallet } from "./wallet";

/** Creates the account with 10,000 test XLM, unless it already exists. */
export async function fund(address: string): Promise<void> {
  if (await loadAccount(address)) return;
  const response = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(address)}`);
  if (!response.ok && !(await loadAccount(address))) {
    throw new Error("The test network could not create a practice wallet. Try again in a minute.");
  }
}

/** What `amount` of Circle's test USDC costs in XLM on Stellar's own exchange, if any is for sale. */
export async function usdcPrice(amount: string): Promise<number | null> {
  const { records } = await horizon.strictReceivePaths([XLM], USDC, amount).call();
  const cheapest = Math.min(...records.map((path) => Number(path.source_amount)));
  return cheapest < 5_000 ? cheapest : null;
}

/** Buys test USDC with test XLM, so nobody has to visit a faucet. */
export async function buyUsdc(wallet: Wallet, amount: string, price: number): Promise<void> {
  await submit(wallet, [
    Operation.changeTrust({ asset: USDC }),
    Operation.pathPaymentStrictReceive({
      sendAsset: XLM,
      sendMax: (price * 1.1).toFixed(7),
      destination: wallet.address,
      destAsset: USDC,
      destAmount: amount,
    }),
  ]);
}

/** Stellar accounts must opt in to a currency before they can receive it. */
export async function allowCurrency(wallet: Wallet, asset: Asset): Promise<void> {
  if (asset.isNative() || (await balanceOf(wallet.address, asset)) !== null) return;
  await submit(wallet, [Operation.changeTrust({ asset })]);
}

/** The balance as decimal text, or null if the account cannot hold this currency. */
export async function balanceOf(address: string, asset: Asset): Promise<string | null> {
  const account = await loadAccount(address);
  const line = account?.balances.find((balance) =>
    asset.isNative()
      ? balance.asset_type === "native"
      : "asset_issuer" in balance &&
        balance.asset_code === asset.code &&
        balance.asset_issuer === asset.issuer,
  );
  return line?.balance ?? null;
}

async function submit(wallet: Wallet, operations: Parameters<TransactionBuilder["addOperation"]>[0][]) {
  const account = await horizon.loadAccount(wallet.address);
  const builder = new TransactionBuilder(account, {
    fee: MAX_FEE,
    networkPassphrase: PASSPHRASE,
  });
  for (const operation of operations) builder.addOperation(operation);
  const { signedTxXdr } = await wallet.signTransaction(builder.setTimeout(60).build().toXDR());
  await horizon.submitTransaction(TransactionBuilder.fromXDR(signedTxXdr, PASSPHRASE));
}

async function loadAccount(address: string): Promise<Horizon.AccountResponse | null> {
  try {
    return await horizon.loadAccount(address);
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) return null;
    throw error;
  }
}
