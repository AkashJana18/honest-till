import { Keypair, contract } from "@stellar/stellar-sdk";

import { PASSPHRASE } from "./network";

export interface Wallet {
  address: string;
  signTransaction: contract.SignTransaction;
}

/** A wallet whose key is held by this program. */
export function keyWallet(keypair: Keypair): Wallet {
  return {
    address: keypair.publicKey(),
    signTransaction: contract.basicNodeSigner(keypair, PASSPHRASE).signTransaction,
  };
}

/**
 * The key this browser keeps for one role, made on first use.
 *
 * Browser storage is a weak place for a key. That is acceptable for a cashier, because the
 * contract limits what the key can do to small refunds to past customers. It is offered to
 * owners and customers only as a practice wallet, on testnet.
 */
export function deviceWallet(role: string): Wallet {
  const slot = `honest-till:key:${role}`;
  let secret = localStorage.getItem(slot);
  if (!secret) {
    secret = Keypair.random().secret();
    localStorage.setItem(slot, secret);
  }
  return keyWallet(Keypair.fromSecret(secret));
}
