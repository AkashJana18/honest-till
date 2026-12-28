import { useState, type ReactNode } from "react";

import { EncryptedText } from "../aceternity/encrypted-text";
import { balanceOf } from "../chain/accounts";
import { formatAmount } from "../chain/money";
import { assetOf } from "../chain/network";
import { saleIdOf } from "../chain/quote";
import { getConfig, getSale, send, tillAs, type Quote } from "../chain/till";
import type { Wallet } from "../chain/wallet";
import { useAction, useLive } from "../ui/hooks";
import { Tick } from "../ui/icons";
import { Notice, Problem, TxLink } from "../ui/parts";
import { Seal } from "../ui/seal";

/** What the customer sees after scanning: who is asking, how much, and then a receipt. */
export function CustomerScreen({
  tillId,
  wallet,
  quote,
  children,
}: {
  tillId: string;
  wallet: Wallet;
  quote: Quote;
  /** Extra help while the bill is unpaid. */
  children?: ReactNode;
}) {
  const saleId = saleIdOf(tillId, quote);
  const view = useLive(
    async () => {
      const [config, sale] = await Promise.all([getConfig(tillId), getSale(tillId, saleId)]);
      const asset = assetOf(config.token);
      return { config, sale, asset, balance: asset && (await balanceOf(wallet.address, asset)) };
    },
    saleId + wallet.address,
  );
  const [hash, setHash] = useState<string>();
  const { busy, error, run } = useAction();

  if (!view.data) return <Notice>{view.error ?? "Reading the code…"}</Notice>;
  const { config, sale, asset, balance } = view.data;
  if (!asset) {
    return (
      <Notice>
        This shop asks for a currency this app does not recognise. It may be a fake. Do not pay.
      </Notice>
    );
  }
  const currency = asset.getCode();

  if (sale) {
    return (
      <article className="slip receipt">
        <Seal id={saleId} size="medium" motion="set">
          <Tick />
        </Seal>
        <h4>
          {config.shop_name} <span>Receipt</span>
        </h4>
        <dl>
          <dt>Paid</dt>
          <dd>
            {formatAmount(sale.amount)} {currency}
          </dd>
          {sale.refunded > 0n && (
            <>
              <dt>Refunded to you</dt>
              <dd>
                {formatAmount(sale.refunded)} {currency}
              </dd>
            </>
          )}
          <dt>Receipt code</dt>
          <dd className="code">
            <EncryptedText text={saleId} charset="0123456789abcdef" revealDelayMs={14} />
          </dd>
        </dl>
        {hash && <TxLink hash={hash} />}
        <p className="hint">Keep the code. With it, the shop can refund you for this sale.</p>
      </article>
    );
  }

  return (
    <section className="ask">
      <Seal id={saleId} size="medium" motion={busy ? "turning" : "still"} />
      <p className="hint">The till shows this same seal for this bill.</p>
      <p>
        <strong>{config.shop_name}</strong> asks for
      </p>
      <h2 className="amount">
        {formatAmount(quote.amount)} <span>{currency}</span>
      </h2>
      <button
        className="big"
        disabled={busy}
        onClick={() =>
          run(async () => {
            const receipt = await send(
              tillAs(wallet, tillId).pay({ payer: wallet.address, quote }),
            );
            setHash(receipt.hash);
          })
        }
      >
        {busy ? "Paying…" : "Pay"}
      </button>
      <p className="hint">
        {balance == null
          ? `This wallet cannot hold ${currency} yet.`
          : `You have ${Number(balance).toFixed(2)} ${currency}.`}
      </p>
      <Problem>{error}</Problem>
      {children}
    </section>
  );
}
