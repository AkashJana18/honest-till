//! Puts a call that must fail on the ledger, so that its refusal is public.
//!
//! Wallets try a call out first and never send one that would fail, which leaves no trace.
//! A thief need not be so polite: they can write the transaction by hand. This does the
//! same, borrowing the storage footprint of a similar call that is allowed.
import {
  Address,
  Operation,
  SorobanDataBuilder,
  TransactionBuilder,
  scValToNative,
  xdr,
  type contract,
} from "@stellar/stellar-sdk";

import { Errors } from "./generated";
import { MAX_FEE, PASSPHRASE, rpcServer } from "./network";
import type { Wallet } from "./wallet";

export interface Refusal {
  hash: string;
  /** The till's error name, or what the network itself objected to. */
  reason: string;
}

export interface ForcedCall {
  tillId: string;
  method: string;
  args: xdr.ScVal[];
  /** An allowed call that touches the same storage. */
  like: contract.AssembledTransaction<unknown>;
  /** Storage the forced call reads besides that. */
  alsoReads?: xdr.LedgerKey[];
}

/** Sends the call signed by `thief`, and throws if the network lets it through. */
export async function force(thief: Wallet, call: ForcedCall): Promise<Refusal> {
  const invocation = new xdr.InvokeContractArgs({
    contractAddress: new Address(call.tillId).toScAddress(),
    functionName: call.method,
    args: call.args,
  });
  // The thief vouches for exactly this call, so only the till's rules stand in the way.
  const authorization = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(invocation),
      subInvocations: [],
    }),
  });
  const footprint = new SorobanDataBuilder(call.like.simulationData.transactionData)
    .appendFootprint(call.alsoReads ?? [], [])
    .build();
  const transaction = new TransactionBuilder(await rpcServer.getAccount(thief.address), {
    fee: MAX_FEE,
    networkPassphrase: PASSPHRASE,
  })
    .addOperation(
      Operation.invokeHostFunction({
        func: xdr.HostFunction.hostFunctionTypeInvokeContract(invocation),
        auth: [authorization],
      }),
    )
    .setSorobanData(footprint)
    .setTimeout(60)
    .build();

  const { signedTxXdr } = await thief.signTransaction(transaction.toXDR());
  const sent = await rpcServer.sendTransaction(TransactionBuilder.fromXDR(signedTxXdr, PASSPHRASE));
  if (sent.status !== "PENDING") {
    throw new Error(`The network did not take the attempt: ${sent.status}`);
  }
  const outcome = await rpcServer.pollTransaction(sent.hash, {
    attempts: 60,
    sleepStrategy: () => 1_000,
  });
  if (outcome.status !== "FAILED") throw new Error(`The attempt ended as ${outcome.status}.`);
  return { hash: sent.hash, reason: reasonFrom(outcome.diagnosticEventsXdr ?? []) };
}

function reasonFrom(events: xdr.DiagnosticEvent[]): string {
  for (const { event } of events) {
    const [name, detail] = event.body.value.topics.map((topic) => scValToNative(topic) as unknown);
    if (name !== "host_fn_failed") continue;
    const error = detail as { type: string; code: number; errorType?: string; value?: string };
    if (error.type === "contract") {
      return Errors[error.code as keyof typeof Errors]?.message ?? `Contract error ${error.code}`;
    }
    // The network's own checks, for example "Auth InvalidAction" for a missing signature.
    return `${error.errorType?.replace("sce", "")} ${error.value?.replace("scec", "")}`;
  }
  return "The network recorded no reason.";
}

/** The storage key of a sale, whether or not it exists. */
export function saleKey(tillId: string, saleId: Uint8Array): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(tillId).toScAddress(),
      key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Sale"), xdr.ScVal.scvBytes(saleId)]),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
}
