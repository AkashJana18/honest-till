/** Says a payment aloud, so a cashier need not look up and cannot be shown a fake screenshot. */
export function announcePayment(amount: string, currency: string) {
  if (!("speechSynthesis" in window)) return;
  const unit = currency === "USDC" ? "dollars" : currency;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(`Received ${amount.replace(/\.00$/, "")} ${unit}`));
}
