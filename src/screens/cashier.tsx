import { useEffect, useState } from "react";

import { formatAmount, parseAmount } from "../chain/money";
import { assetOf } from "../chain/network";
import { newQuote, saleIdOf } from "../chain/quote";
import {
  getCashier,
  getConfig,
  getRefundLeft,
  getSale,
  send,
  tillAs,
  type Quote,
  type Shift,
} from "../chain/till";
import type { Wallet } from "../chain/wallet";
import { useAction, useLive } from "../ui/hooks";
import { Backspace, Tick } from "../ui/icons";
import { hireLink, payLink } from "../ui/links";
import { Notice, Problem, QrLink, ShiftSlip } from "../ui/parts";
import { rememberSale, useRecentSales } from "../ui/recent-sales";
import { Seal } from "../ui/seal";
import { announcePayment } from "../ui/voice";
import { RefundByCode, SaleRow } from "./refund";

interface Props {
  tillId: string;
  wallet: Wallet;
  /** Told about each code shown, and null when it is taken down. */
  onQuote?: (quote: Quote | null) => void;
}

export function CashierScreen({ tillId, wallet, onQuote }: Props) {
  const me = useLive(
    async () => {
      const [config, record] = await Promise.all([
        getConfig(tillId),
        getCashier(tillId, wallet.address),
      ]);
      const refundLeft = record ? await getRefundLeft(tillId, wallet.address) : 0n;
      return { config, record, refundLeft };
    },
    tillId + wallet.address,
  );
  const recent = useRecentSales(tillId);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [closed, setClosed] = useState<{ id: number; shift: Shift } | null>(null);
  const { busy, error, run } = useAction();

  if (!me.data) return <Notice>{me.error ?? "Opening the till…"}</Notice>;
  const { config, record, refundLeft } = me.data;
  const currency = assetOf(config.token)?.getCode() ?? "unknown currency";
  const till = tillAs(wallet, tillId);
  const show = (next: Quote | null) => {
    // Remembered before it is paid, so a reload or a late payment cannot lose the sale.
    if (next) rememberSale(tillId, saleIdOf(tillId, next));
    setQuote(next);
    onQuote?.(next);
  };

  if (!record) {
    return (
      <Notice>
        <h2>Ask the owner to scan this</h2>
        <p>
          It adds this phone to the staff of <strong>{config.shop_name}</strong>. The phone keeps its
          own key; the owner never sees it, and can switch it off at any time.
        </p>
        <QrLink link={hireLink(tillId, wallet.address)} label="Link to hire this phone" />
      </Notice>
    );
  }

  const openShift = record.open_shift;
  if (openShift == null) {
    return (
      <div className="stack">
        {closed && <ShiftSlip {...closed} currency={currency} />}
        <button
          className="big"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await send(till.open_shift({ cashier: wallet.address }));
              setClosed(null);
            })
          }
        >
          {busy ? "Starting…" : "Start shift"}
        </button>
        <Problem>{error}</Problem>
      </div>
    );
  }

  return (
    <div className="stack">
      {quote ? (
        <Waiting
          key={quote.nonce.toString()}
          tillId={tillId}
          quote={quote}
          currency={currency}
          onDone={() => show(null)}
        />
      ) : (
        <Keypad currency={currency} onCharge={(amount) => show(newQuote(wallet.address, amount))} />
      )}

      <section>
        <h3>Recent sales</h3>
        <p className="hint">
          You can refund {formatAmount(refundLeft)} {currency} more today.
        </p>
        <ul className="sales">
          {recent.slice(0, 8).map((saleId) => (
            <SaleRow key={saleId} hideUnpaid {...{ tillId, wallet, currency, saleId }} />
          ))}
        </ul>
        <RefundByCode {...{ tillId, wallet, currency }} />
      </section>

      <button
        className="quiet"
        disabled={busy || quote !== null}
        onClick={() =>
          run(async () => {
            const by = wallet.address;
            const { value } = await send(till.close_shift({ by, cashier: by }));
            setClosed({ id: openShift, shift: value });
          })
        }
      >
        {busy ? "Closing…" : "Close shift"}
      </button>
      <Problem>{error}</Problem>
    </div>
  );
}

const DELETE = "Delete";
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", DELETE];

function Keypad({ currency, onCharge }: { currency: string; onCharge: (amount: bigint) => void }) {
  const [text, setText] = useState("");
  const amount = parseAmount(text);
  const press = (key: string) =>
    setText((old) => {
      if (key === DELETE) return old.slice(0, -1);
      const next = old + key;
      return /^\d{0,7}(\.\d{0,2})?$/.test(next) ? next : old;
    });

  return (
    <form
      className="keypad"
      onSubmit={(event) => {
        event.preventDefault();
        if (amount) onCharge(amount);
      }}
    >
      <output className="display" aria-label="Amount">
        {text || "0"} <span>{currency}</span>
      </output>
      <div className="keys">
        {KEYS.map((key) => (
          <button type="button" key={key} aria-label={key} onClick={() => press(key)}>
            {key === DELETE ? <Backspace /> : key}
          </button>
        ))}
      </div>
      <button className="big" disabled={!amount}>
        Charge
      </button>
    </form>
  );
}

/** Shows the code and watches the ledger for exactly this sale. */
function Waiting({
  tillId,
  quote,
  currency,
  onDone,
}: {
  tillId: string;
  quote: Quote;
  currency: string;
  onDone: () => void;
}) {
  const saleId = saleIdOf(tillId, quote);
  const sale = useLive(() => getSale(tillId, saleId), saleId, 2);
  const paid = Boolean(sale.data);
  const amount = formatAmount(quote.amount);

  useEffect(() => {
    if (paid) announcePayment(amount, currency);
  }, [paid, amount, currency]);

  if (paid) {
    return (
      <section className="paid" aria-live="assertive">
        <Seal id={saleId} size="medium" motion="set">
          <Tick />
        </Seal>
        <h2>
          Paid {amount} {currency}
        </h2>
        <p>The money is in the till. Hand over the goods.</p>
        <button className="big" onClick={onDone}>
          Next customer
        </button>
      </section>
    );
  }
  return (
    <section className="waiting">
      <h2 className="amount">
        {amount} <span>{currency}</span>
      </h2>
      <QrLink link={payLink(tillId, quote)} label={`Code to pay ${amount} ${currency}`} />
      <div className="pending">
        <Seal id={saleId} size="small" motion="turning" />
        <p role="status">Waiting for the customer to pay…</p>
      </div>
      <Problem>{sale.error}</Problem>
      <button className="quiet" onClick={onDone}>
        Cancel
      </button>
    </section>
  );
}
