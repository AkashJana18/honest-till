import { useState } from "react";

import { formatAmount, parseAmount } from "../chain/money";
import { getSale, saleIdBytes, send, tillAs } from "../chain/till";
import type { Wallet } from "../chain/wallet";
import { useAction, useLive } from "../ui/hooks";
import { Address, Problem, TxLink } from "../ui/parts";
import { Seal } from "../ui/seal";

interface Props {
  tillId: string;
  wallet: Wallet;
  currency: string;
}

/** One sale, with a refund button while anything is left to give back. */
export function SaleRow({
  tillId,
  wallet,
  currency,
  saleId,
  hideUnpaid = false,
}: Props & { saleId: string; hideUnpaid?: boolean }) {
  const sale = useLive(() => getSale(tillId, saleId), saleId, 10);
  const [amount, setAmount] = useState<string | null>(null);
  const [hash, setHash] = useState<string>();
  const { busy, error, run } = useAction();

  if (!sale.data) {
    if (hideUnpaid && !sale.error) return null;
    const unpaid = sale.data === null && "No such sale was ever paid here.";
    return <li>{unpaid || sale.error || "Looking it up…"}</li>;
  }

  const { payer, paid_at, refunded } = sale.data;
  const left = sale.data.amount - refunded;
  const refund = () =>
    run(async () => {
      const units = parseAmount(amount ?? "");
      if (units === null) throw new Error("Enter an amount, such as 4.50.");
      const receipt = await send(
        tillAs(wallet, tillId).refund({
          by: wallet.address,
          sale_id: saleIdBytes(saleId),
          amount: units,
        }),
      );
      setHash(receipt.hash);
      setAmount(null);
    });

  return (
    <li>
      <Seal id={saleId} size="small" />
      <div>
        <strong>
          {formatAmount(sale.data.amount)} {currency}
        </strong>
        <small>
          {new Date(Number(paid_at) * 1000).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          from <Address value={payer} />
          {refunded > 0n && `, ${formatAmount(refunded)} refunded`}
        </small>
      </div>
      {left > 0n && amount === null && (
        <button
          type="button"
          className="quiet"
          onClick={() => setAmount(formatAmount(left).replace(/,/g, ""))}
        >
          Refund
        </button>
      )}
      {amount !== null && (
        <form
          className="field-row"
          onSubmit={(event) => {
            event.preventDefault();
            void refund();
          }}
        >
          <label>
            Give back
            <input
              value={amount}
              inputMode="decimal"
              autoFocus
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <button disabled={busy}>{busy ? "Refunding…" : "Refund"}</button>
          <button type="button" className="quiet" onClick={() => setAmount(null)}>
            Cancel
          </button>
          <p className="hint">Goes back to the wallet that paid. There is no other choice.</p>
        </form>
      )}
      {hash && <TxLink hash={hash}>Refund sent</TxLink>}
      <Problem>{error}</Problem>
    </li>
  );
}

/** Finds an older sale from the code on the customer's receipt. */
export function RefundByCode(props: Props) {
  const [code, setCode] = useState("");
  const saleId = code.trim().toLowerCase();
  const complete = /^[0-9a-f]{64}$/.test(saleId);
  return (
    <details className="by-code">
      <summary>Refund from a receipt code</summary>
      <label>
        Receipt code
        <input value={code} spellCheck={false} onChange={(event) => setCode(event.target.value)} />
      </label>
      {complete ? (
        <ul className="sales">
          <SaleRow key={saleId} {...props} saleId={saleId} />
        </ul>
      ) : (
        code && <p className="hint">A receipt code has 64 letters and digits.</p>
      )}
    </details>
  );
}
