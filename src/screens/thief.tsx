import { useState } from "react";

import { explain } from "../chain/errors";
import type { Refusal } from "../chain/force";
import { THEFTS, type Scene, type Theft } from "../chain/thefts";
import { Panel } from "../ui/panel";
import { TxLink } from "../ui/parts";

type Outcome = { refusal: Refusal } | { problem: string };

/** Lets you be the dishonest cashier. Every attempt really goes to the network. */
export function Thief({ scene }: { scene: Scene }) {
  const [running, setRunning] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});

  const attempt = async (thefts: Theft[]) => {
    for (const theft of thefts) {
      setRunning(theft.title);
      let outcome: Outcome;
      try {
        outcome = { refusal: await theft.attempt(scene) };
      } catch (error) {
        outcome = { problem: explain(error) };
      }
      setOutcomes((old) => ({ ...old, [theft.title]: outcome }));
    }
    setRunning(null);
  };

  const stopped = Object.values(outcomes).filter((outcome) => "refusal" in outcome).length;

  return (
    <Panel className="thief">
      <div className="counter-head">
        <h2>Now rob the till</h2>
        <button
          disabled={running !== null}
          onClick={() => {
            setOutcomes({});
            void attempt(THEFTS);
          }}
        >
          {running ? `Trying… ${stopped} stopped` : "Try everything"}
        </button>
      </div>
      <p>
        You are the cashier, with the cashier's key and a hand-written transaction. Each attempt goes
        to the network, which records it as failed.
      </p>
      <ol>
        {THEFTS.map((theft) => {
          const outcome = outcomes[theft.title];
          return (
            <li key={theft.title}>
              <div>
                <h3>{theft.title}</h3>
                <p>“{theft.plan}”</p>
              </div>
              {outcome ? (
                <Result outcome={outcome} theft={theft} />
              ) : (
                <button
                  className="danger"
                  disabled={running !== null}
                  onClick={() => attempt([theft])}
                >
                  {running === theft.title ? "Trying…" : "Try it"}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function Result({ outcome, theft }: { outcome: Outcome; theft: Theft }) {
  if ("problem" in outcome) return <p className="problem">Not tested: {outcome.problem}</p>;
  const { reason, hash } = outcome.refusal;
  return (
    <>
      <div role="status">
        <p>{reason === theft.expected ? theft.rule : "The network refused for another reason."}</p>
        <TxLink hash={hash}>{reason}</TxLink>
      </div>
      <strong className="stamp">Stopped</strong>
    </>
  );
}
