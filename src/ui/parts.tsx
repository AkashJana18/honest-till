import QRCode from "qrcode";
import { useEffect, useState, type ReactNode } from "react";

import type { Shift } from "../chain/till";
import { formatAmount } from "../chain/money";
import { accountUrl, txUrl } from "../chain/network";

export const Notice = ({ children }: { children: ReactNode }) => (
  <section className="notice">{children}</section>
);

export const Problem = ({ children }: { children: ReactNode }) =>
  children ? (
    <p className="problem" role="alert">
      {children}
    </p>
  ) : null;

export const TxLink = ({ hash, children }: { hash: string; children?: ReactNode }) => (
  <a className="proof" href={txUrl(hash)} target="_blank" rel="noreferrer">
    {children ?? "See it on the ledger"}
  </a>
);

export const Address = ({ value }: { value: string }) => (
  <a className="address" href={accountUrl(value)} target="_blank" rel="noreferrer" title={value}>
    {value.slice(0, 4)}…{value.slice(-4)}
  </a>
);

/** A link as a QR code, with the link itself for anyone who cannot scan. */
export function QrLink({ link, label }: { link: string; label: string }) {
  const [image, setImage] = useState<string>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let current = true;
    setCopied(false);
    QRCode.toDataURL(link, { margin: 1, width: 480, errorCorrectionLevel: "L" }).then(
      (url) => current && setImage(url),
    );
    return () => {
      current = false;
    };
  }, [link]);

  return (
    <figure className="qr">
      {image && <img src={image} alt={label} />}
      <figcaption>
        {navigator.clipboard && ( // missing when the page is not served over HTTPS
          <button
            type="button"
            className="quiet"
            onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** A shift's totals, printed like the slip a till prints at closing time. */
export function ShiftSlip({
  id,
  shift,
  currency,
}: {
  id: number;
  shift: Shift;
  currency: string;
}) {
  const time = (seconds: bigint) =>
    new Date(Number(seconds) * 1000).toLocaleString([], {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <article className="slip">
      <h4>
        Shift {id} <span>{shift.name}</span>
      </h4>
      <dl>
        <dt>Opened</dt>
        <dd>{time(shift.opened_at)}</dd>
        <dt>Closed</dt>
        <dd>{shift.closed_at ? time(shift.closed_at) : "still open"}</dd>
        <dt>Sales ({shift.sales})</dt>
        <dd>{formatAmount(shift.taken)}</dd>
        <dt>Refunds ({shift.refunds})</dt>
        <dd>{formatAmount(-shift.refunded)}</dd>
        <dt className="total">Net {currency}</dt>
        <dd className="total">{formatAmount(shift.taken - shift.refunded)}</dd>
      </dl>
    </article>
  );
}
