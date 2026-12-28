import { Buffer } from "buffer";

import { xdr, type Asset, type contract } from "@stellar/stellar-sdk";

import { TillError } from "./errors";
import { Client, type Cashier, type Config, type Quote, type Sale, type Shift } from "./generated";
import { toHex } from "./hex";
import { MAX_FEE, PASSPHRASE, RPC_URL, TILL_WASM_HASH, rpcServer, tokenOf } from "./network";
import type { Wallet } from "./wallet";

export type { Cashier, Config, Quote, Sale, Shift };

/** A change that is now on the ledger. */
export interface Receipt<T> {
  value: T;
  hash: string;
}

const connection = {
  rpcUrl: RPC_URL,
  networkPassphrase: PASSPHRASE,
  server: rpcServer,
  fee: MAX_FEE,
};

/** A client that can only look. */
export const readTill = (tillId: string) => new Client({ ...connection, contractId: tillId });

/** A client that acts, and pays its fees, as `wallet`. */
export const tillAs = (wallet: Wallet, tillId: string) =>
  new Client({
    ...connection,
    contractId: tillId,
    publicKey: wallet.address,
    signTransaction: wallet.signTransaction,
  });

type Call<T> = Promise<contract.AssembledTransaction<contract.Result<T>>>;

/** Signs and sends a call, and waits until the ledger has it. Throws TillError on a refusal. */
export async function send<T>(call: Call<T>): Promise<Receipt<T>> {
  const transaction = await call;
  unwrap(transaction.result); // a refusal shows up here, before anything is signed
  const sent = await transaction.signAndSend();
  return { value: unwrap(sent.result), hash: sent.sendTransactionResponse!.hash };
}

function unwrap<T>(result: contract.Result<T>): T {
  if (result.isErr()) throw new TillError(result.unwrapErr().message);
  return result.unwrap();
}

export interface ShopRules {
  shopName: string;
  currency: Asset;
  refundWindowSeconds: number;
}

/** Deploys a till owned by `owner`. The shop's day starts at midnight where this runs. */
export async function openShop(owner: Wallet, rules: ShopRules): Promise<Receipt<string>> {
  const transaction = await Client.deploy(
    {
      owner: owner.address,
      shop_name: rules.shopName,
      token: tokenOf(rules.currency),
      refund_window: BigInt(rules.refundWindowSeconds),
      day_starts: localMidnightUtcSeconds(),
    },
    {
      ...connection,
      wasmHash: TILL_WASM_HASH,
      publicKey: owner.address,
      signTransaction: owner.signTransaction,
    },
  );
  const sent = await transaction.signAndSend();
  return { value: sent.result.options.contractId, hash: sent.sendTransactionResponse!.hash };
}

function localMidnightUtcSeconds(): number {
  const minutes = new Date().getTimezoneOffset();
  return ((minutes * 60) % 86_400 + 86_400) % 86_400;
}

export async function getSale(tillId: string, saleId: string): Promise<Sale | null> {
  const { result } = await readTill(tillId).sale({ sale_id: saleIdBytes(saleId) });
  return result ?? null;
}

export async function getCashier(tillId: string, address: string): Promise<Cashier | null> {
  const { result } = await readTill(tillId).cashier({ cashier: address });
  return result ?? null;
}

export async function getRefundLeft(tillId: string, address: string): Promise<bigint> {
  const { result } = await readTill(tillId).refund_left({ cashier: address });
  return unwrap(result);
}

/** Reads the shop's rules, after checking that they are enforced by the code in this repository. */
export async function getConfig(tillId: string): Promise<Config> {
  await requireGenuine(tillId);
  return (await readTill(tillId).config()).result;
}

const genuine = new Set<string>();

/** Anyone can deploy a contract that looks like a till. Only this exact code behaves like one. */
async function requireGenuine(tillId: string): Promise<void> {
  if (genuine.has(tillId)) return;
  if ((await getCodeHash(tillId)) !== TILL_WASM_HASH) {
    throw new TillError("This is not a genuine Honest Till, or it is another version. Do not pay it.");
  }
  genuine.add(tillId);
}

/** The hash of the code a contract runs, or null for contracts that have none of their own. */
async function getCodeHash(contractId: string): Promise<string | null> {
  const key = xdr.ScVal.scvLedgerKeyContractInstance();
  const { val: entry } = await rpcServer.getContractData(contractId, key);
  if (entry.type !== "contractData" || entry.value.val.type !== "scvContractInstance") return null;
  const { executable } = entry.value.val.value;
  return executable.type === "contractExecutableWasm" ? toHex(executable.value.value) : null;
}

/** The generated client asks for a Buffer, which is a Uint8Array with extra methods. */
export function saleIdBytes(hex: string): Buffer {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new TillError("That is not a receipt code.");
  return Buffer.from(hex, "hex");
}
