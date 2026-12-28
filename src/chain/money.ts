/** Every Stellar asset has seven decimals; the contract counts in these units. */
const DECIMALS = 7;
const UNIT = 10n ** BigInt(DECIMALS);

/** "12.5" to 125000000n. Returns null for anything that is not a plain positive amount. */
export function parseAmount(text: string): bigint | null {
  const match = /^(\d{1,12})(?:\.(\d{1,7}))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  const units = BigInt(whole!) * UNIT + BigInt(fraction.padEnd(DECIMALS, "0"));
  return units > 0n ? units : null;
}

/** 125000000n to "12.50". Shows at least cents, and more only when they matter. */
export function formatAmount(units: bigint): string {
  const sign = units < 0n ? "-" : "";
  const absolute = units < 0n ? -units : units;
  const whole = (absolute / UNIT).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const fraction = (absolute % UNIT).toString().padStart(DECIMALS, "0");
  return `${sign}${whole}.${fraction.replace(/0{1,5}$/, "")}`;
}
