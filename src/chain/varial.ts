import { requestAccess, signTransaction } from "@stellar/varial-sdk";

import { PASSPHRASE } from "./network";
import type { Wallet } from "./wallet";

/** Asks the Varial browser extension for access. */
export async function varialWallet(): Promise<Wallet> {
  const { address, error } = await requestAccess();
  if (error || !address) {
    throw new Error(error?.message ?? "Varial is not installed or did not grant access.");
  }
  return {
    address,
    signTransaction: (xdr) => signTransaction(xdr, { networkPassphrase: PASSPHRASE, address }),
  };
}
