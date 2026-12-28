import { useState } from "react";

import { DEMO, openDemoShop, type DemoShop } from "../chain/demo";
import { explain } from "../chain/errors";
import { TILL_WASM_HASH } from "../chain/network";
import type { Quote } from "../chain/till";
import { deviceWallet } from "../chain/wallet";
import { CashierScreen } from "../screens/cashier";
import { CustomerScreen } from "../screens/customer";
import { OwnerScreen } from "../screens/owner";
import { Thief } from "../screens/thief";
import { Key, Phone, Till } from "../ui/icons";
import { Panel } from "../ui/panel";
import { Notice, Problem } from "../ui/parts";
import { rememberSale } from "../ui/recent-sales";
import { Seal } from "../ui/seal";

/** A new contract build starts a new demo, because it cannot read an old shop. */
const SLOT = `honest-till:demo:${TILL_WASM_HASH.slice(0, 8)}`;

const cast = () => ({
  owner: deviceWallet("demo-owner"),
  cashier: deviceWallet("demo-cashier"),
  customer: deviceWallet("demo-customer"),
});

function savedShop(): DemoShop | null {
  const text = localStorage.getItem(SLOT);
  return text ? (JSON.parse(text) as DemoShop) : null;
}

export function DemoPage() {
  const [shop, setShop] = useState(savedShop);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    setError(null);
    setStep("Starting");
    try {
      const opened = await openDemoShop(cast(), setStep);
      rememberSale(opened.tillId, opened.saleId);
      localStorage.setItem(SLOT, JSON.stringify(opened));
      setShop(opened);
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setStep(null);
    }
  };

  if (!shop || step) {
    return (
      <Notice>
        <Seal id={TILL_WASM_HASH} size="medium" motion={step ? "turning" : "still"} />
        <h1>A whole shop on one screen</h1>
        <p>
          This opens a real shop on Stellar's test network: an owner, a cashier called{" "}
          {DEMO.cashierName}, and a customer with practice dollars. You play all three, and then the
          thief.
        </p>
        <button className="big" disabled={step !== null} onClick={open}>
          {step ? `${step}…` : "Open the shop"}
        </button>
        <p className="hint" role="status">
          {step ? "Each step waits for the ledger, about five seconds." : "Takes about half a minute."}
        </p>
        <Problem>{error}</Problem>
      </Notice>
    );
  }
  return (
    <Counter
      key={shop.tillId}
      shop={shop}
      onRestart={() => {
        localStorage.removeItem(SLOT);
        setShop(null);
      }}
    />
  );
}

function Counter({ shop, onRestart }: { shop: DemoShop; onRestart: () => void }) {
  const [{ owner, cashier, customer }] = useState(cast);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [scanned, setScanned] = useState<Quote | null>(null);
  const { tillId } = shop;

  return (
    <div className="counter">
      <div className="counter-head">
        <h1>{DEMO.shopName}</h1>
        <button className="quiet" onClick={onRestart}>
          Start over
        </button>
      </div>
      <div className="devices">
        <Panel className="device">
          <h2>
            <Till /> {DEMO.cashierName}, the cashier
          </h2>
          <CashierScreen tillId={tillId} wallet={cashier} onQuote={setQuote} />
        </Panel>
        <Panel className="device">
          <h2>
            <Phone /> The customer
          </h2>
          {quote && quote !== scanned && (
            <button className="big" onClick={() => setScanned(quote)}>
              Scan {DEMO.cashierName}'s code
            </button>
          )}
          {scanned ? (
            <CustomerScreen tillId={tillId} wallet={customer} quote={scanned} />
          ) : (
            !quote && (
              <Notice>
                Enter a price on {DEMO.cashierName}'s till and press Charge. Then scan the code here.
              </Notice>
            )
          )}
        </Panel>
        <Panel className="device">
          <h2>
            <Key /> The owner
          </h2>
          <OwnerScreen tillId={tillId} wallet={owner} hire={cashier.address} />
        </Panel>
      </div>
      <Thief scene={{ tillId, owner: owner.address, thief: cashier, saleId: shop.saleId }} />
    </div>
  );
}
