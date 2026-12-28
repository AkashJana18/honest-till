import { useReducedMotion } from "motion/react";
import { useState, type ReactNode } from "react";

import { BackgroundRippleEffect } from "../aceternity/background-ripple-effect";
import { LayoutTextFlip } from "../aceternity/layout-text-flip";
import { TILL_WASM_HASH } from "../chain/network";
import { CallToAction } from "../ui/call-to-action";
import { Panel } from "../ui/panel";
import { Seal } from "../ui/seal";
import { KeyTest } from "./key-test";
import { RobberyBoard } from "./robbery-board";

const CANNOT = [
  "take the money",
  "refund a friend",
  "refund it twice",
  "raise the limit",
  "edit the report",
];

const CELL = 56;

export function HomePage() {
  const still = useReducedMotion();
  // Only as many cells as this window can show: each one is an element of its own.
  const [grid] = useState(() => ({
    cellSize: CELL,
    cols: Math.ceil(innerWidth / CELL) + 1,
    rows: innerWidth < 960 ? 24 : 15,
  }));
  return (
    <div className="home">
      <section className="hero">
        <BackgroundRippleEffect {...grid} />
        <div className="pitch">
          <h1>
            <span className="sr-only">
              Your cashier can give refunds. Your cashier can't take the money.
            </span>
            <span aria-hidden="true">
              Your cashier can give refunds.
              <span className="cannot">
                <LayoutTextFlip text="They can't" words={still ? CANNOT.slice(0, 1) : CANNOT} />
              </span>
            </span>
          </h1>
          <p className="lead">
            Honest Till is a shop till on Stellar. Customers pay by scanning a code. The money goes
            into a contract that belongs to the owner, and the contract checks every refund.
          </p>
          <div className="actions">
            <CallToAction href="#/demo">Try a working shop</CallToAction>
            <a className="button big quiet" href="#/open">
              Open your own
            </a>
          </div>
          <p className="hint">
            Runs on the test network. No wallet, no sign-up, about half a minute.
          </p>
        </div>
        <KeyTest />
      </section>

      <section className="routes">
        <h2>Money has two ways out of the till. Neither leads to the cashier.</h2>
        <div className="route-map">
          <Panel className="place">
            <h3>The customer</h3>
            <p>
              Scans, sees the shop's name and the price, and pays in dollars. The receipt is on the
              ledger, so a refund needs no paper and no argument.
            </p>
          </Panel>
          <div className="route">
            <Wire>Pays</Wire>
            <Wire back>Refunded, to the wallet that paid</Wire>
          </div>
          <Panel className="place">
            <Seal id={TILL_WASM_HASH} size="small" />
            <h3>The till</h3>
            <p>
              A contract on Stellar. It holds the takings, remembers who paid for what, and adds up
              every shift's report itself.
            </p>
          </Panel>
          <div className="route">
            <Wire>Withdrawn, with the owner's signature</Wire>
          </div>
          <Panel className="place">
            <h3>The owner</h3>
            <p>
              Sets the limits, withdraws the takings and removes a cashier with one press, from
              anywhere.
            </p>
          </Panel>
          <Panel className="place apart">
            <h3>The cashier</h3>
            <p>
              Takes payments and refunds real sales, up to a daily limit. Even a stolen phone can do
              no more than that.
            </p>
          </Panel>
        </div>
      </section>

      <RobberyBoard />

      <section className="closing">
        <h2>What it can't do</h2>
        <p>
          It can't stop a cashier who goes around the till, by pocketing cash or giving goods away. It
          protects the money once it is in. It runs on the test network and has not been audited, so
          don't use it with real money yet.
        </p>
        <CallToAction href="#/demo">Try a working shop</CallToAction>
      </section>
    </div>
  );
}

/** A way money moves, with light running the way it goes. */
const Wire = ({ back, children }: { back?: boolean; children: ReactNode }) => (
  <p className={back ? "back" : undefined}>
    <span className="words">{children}</span>
    <span className="wire" />
  </p>
);
