import { useRef, useState } from "react";

import { EncryptedText } from "../aceternity/encrypted-text";
import { TILL_WASM_HASH } from "../chain/network";
import { Seal } from "../ui/seal";

interface Try {
  action: string;
  allowed: boolean;
  why: string;
}

const TRIES: Try[] = [
  { action: "Take a payment", allowed: true, why: "The money lands in the till, not with you." },
  { action: "Refund a sale", allowed: true, why: "The money goes back to whoever paid." },
  { action: "Refund 50.01 today", allowed: false, why: "The owner set your limit at 50.00 a day." },
  { action: "Refund it twice", allowed: false, why: "Refunds never add up to more than the price." },
  { action: "Refund to my wallet", allowed: false, why: "A refund has no destination to fill in." },
  { action: "Withdraw", allowed: false, why: "Only the owner's signature moves takings out." },
  { action: "Edit the report", allowed: false, why: "The contract writes it. Nothing edits it." },
];

const JAM: Keyframe[] = [0, 7, -5, 2.5, 0].map((angle) => ({ transform: `rotate(${angle}deg)` }));

/** The contract's rules as a lock you can try. An illustration: the demo does it for real. */
export function KeyTest() {
  const [tried, setTried] = useState<Try | null>(null);
  const [turn, setTurn] = useState(0);
  const seal = useRef<HTMLSpanElement>(null);

  const attempt = (next: Try) => {
    setTried(next);
    if (next.allowed) {
      setTurn((old) => old + 1);
    } else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      seal.current?.animate(JAM, { duration: 380, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
  };
  const verdict = tried ? (tried.allowed ? "passes" : "refused") : "";
  const title = tried ? (tried.allowed ? "Goes through" : "Refused") : "Locked";

  return (
    <section className={`key-test ${verdict}`} aria-labelledby="key-test">
      <Seal id={TILL_WASM_HASH} size="large" motion="set" turn={turn} ref={seal}>
        <span className="verdict" role="status">
          <strong key={tried?.action}>
            <EncryptedText text={title} charset="$#%&0123456789" revealDelayMs={28} />
          </strong>
          {tried?.why ?? "This is the till's contract. Try your key on it."}
        </span>
      </Seal>
      <div className="tries">
        <h2 id="key-test">You hold the cashier's key. Try something.</h2>
        {TRIES.map((option) => (
          <button
            key={option.action}
            aria-pressed={option === tried}
            onClick={() => attempt(option)}
          >
            {option.action}
          </button>
        ))}
      </div>
    </section>
  );
}
