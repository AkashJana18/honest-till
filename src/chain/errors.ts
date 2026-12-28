/** The contract said no. The message is the error's description in the contract source. */
export class TillError extends Error {}

/** Turns anything thrown on the way to the network into one readable sentence. */
export function explain(error: unknown): string {
  if (error instanceof TillError) return error.message;
  const text = error instanceof Error ? error.message : String(error);
  // These two come from the currency's own contract, not from the till.
  if (/Error\(Contract, #10\)/.test(text)) return "There is not enough money in this wallet.";
  if (/Error\(Contract, #13\)/.test(text)) return "This wallet is not set up to hold that currency.";
  if (/account not found/i.test(text)) return "This wallet does not exist on the test network yet.";
  if (/reject|declin|denied/i.test(text)) return "You cancelled the request.";
  // Chrome, Node and Safari each word this differently.
  if (/failed to fetch|fetch failed|load failed/i.test(text)) {
    return "Could not reach the network. Try again.";
  }
  return text.split("\n")[0]!.slice(0, 200);
}
