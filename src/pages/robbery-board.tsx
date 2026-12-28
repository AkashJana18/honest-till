import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { TextFlippingBoard } from "../aceternity/text-flipping-board";
import { txUrl } from "../chain/network";
import { RECORD } from "./record";

const SECONDS_EACH = 7;

/** The nine recorded thefts. A station board plays them in turn until you point at one. */
export function RobberyBoard() {
  const [shown, setShown] = useState(0);
  const [held, setHeld] = useState(false);
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section);
  const still = useReducedMotion();

  useEffect(() => {
    if (!inView || held || still) return;
    const timer = setInterval(() => setShown((at) => (at + 1) % RECORD.length), SECONDS_EACH * 1000);
    return () => clearInterval(timer);
  }, [inView, held, still]);

  const { attempt, reason } = RECORD[shown]!;
  return (
    <section
      className="record"
      ref={section}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <header>
        <h2>We robbed it nine times. The ledger has the record.</h2>
        <p>
          Each attempt used a real cashier's key and really went to the test network, which refused
          it. Open any of them on a public explorer.
        </p>
        <div aria-hidden="true">
          <TextFlippingBoard
            className="board"
            text={inView ? `${attempt}\n\nRefused:\n${reason}` : ""}
            duration={still ? 0.05 : 0.7}
          />
        </div>
      </header>
      <ul>
        {RECORD.map((theft, at) => (
          <li key={theft.hash}>
            <a
              className={at === shown ? "shown" : undefined}
              href={txUrl(theft.hash)}
              target="_blank"
              rel="noreferrer"
              onPointerEnter={() => setShown(at)}
              onFocus={() => setShown(at)}
            >
              <strong>{theft.attempt}</strong>
              <span>{theft.reason}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
