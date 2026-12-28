import { useState } from "react";

import { allowCurrency } from "../chain/accounts";
import { formatAmount, parseAmount } from "../chain/money";
import { assetOf, contractUrl } from "../chain/network";
import {
  getCashier,
  getConfig,
  getRefundLeft,
  readTill,
  send,
  tillAs,
  type Cashier,
  type Shift,
} from "../chain/till";
import type { Wallet } from "../chain/wallet";
import { useAction, useLive } from "../ui/hooks";
import { cashierLink } from "../ui/links";
import { Address, Notice, Problem, QrLink, ShiftSlip } from "../ui/parts";
import { RefundByCode } from "./refund";

const REPORTS_SHOWN = 4;

interface Member extends Cashier {
  address: string;
  refundLeft: bigint;
}

async function loadShop(tillId: string) {
  const till = readTill(tillId);
  const [config, balance, addresses, count] = await Promise.all([
    getConfig(tillId),
    till.balance().then((call) => call.result),
    till.staff().then((call) => call.result),
    till.shift_count().then((call) => call.result),
  ]);
  const ids = Array.from({ length: Math.min(count, REPORTS_SHOWN) }, (_, back) => count - back);
  const [staff, shifts] = await Promise.all([
    Promise.all(addresses.map((address) => loadMember(tillId, address))),
    Promise.all(ids.map(async (id) => ({ id, shift: (await till.shift({ id })).result }))),
  ]);
  return {
    config,
    balance,
    staff: staff.filter((member) => member !== null),
    shifts: shifts.filter((entry): entry is { id: number; shift: Shift } => entry.shift != null),
  };
}

async function loadMember(tillId: string, address: string): Promise<Member | null> {
  const record = await getCashier(tillId, address);
  return record && { ...record, address, refundLeft: await getRefundLeft(tillId, address) };
}

export function OwnerScreen({
  tillId,
  wallet,
  hire,
}: {
  tillId: string;
  wallet: Wallet;
  /** A phone asking to be added, if it is not on staff already. */
  hire?: string | null;
}) {
  const shop = useLive(() => loadShop(tillId), tillId);
  if (!shop.data) return <Notice>{shop.error ?? "Counting the till…"}</Notice>;

  const { config, balance, staff, shifts } = shop.data;
  const asset = assetOf(config.token);
  const currency = asset?.getCode() ?? "unknown currency";
  const waiting = staff.some((member) => member.address === hire) ? null : hire;

  return (
    <div className="stack">
      <section className="balance">
        <p>In the till</p>
        <h2 className="amount">
          {formatAmount(balance)} <span>{currency}</span>
        </h2>
        <Withdraw
          balance={balance}
          onWithdraw={async (amount) => {
            if (asset) await allowCurrency(wallet, asset);
            await send(tillAs(wallet, tillId).withdraw({ to: wallet.address, amount }));
          }}
        />
        <a className="proof" href={contractUrl(tillId)} target="_blank" rel="noreferrer">
          See this till on the ledger
        </a>
      </section>

      <section>
        <h3>Staff</h3>
        <ul className="staff">
          {staff.map((member) => (
            <StaffRow key={member.address} {...{ tillId, wallet, member, currency }} />
          ))}
        </ul>
        {staff.length === 0 && <p className="hint">Nobody yet. Add a cashier to start selling.</p>}
        <AddCashier key={waiting} {...{ tillId, wallet, currency }} hire={waiting} />
      </section>

      <section>
        <h3>Closing reports</h3>
        <p className="hint">
          Added up by the contract as money moves. Nobody can edit them, and a missing number would
          show.
        </p>
        <div className="slips">
          {shifts.map(({ id, shift }) => (
            <ShiftSlip key={id} {...{ id, shift, currency }} />
          ))}
        </div>
        {shifts.length === 0 && <p className="hint">The first shift will appear here.</p>}
      </section>

      <RefundByCode {...{ tillId, wallet, currency }} />
    </div>
  );
}

function Withdraw({
  balance,
  onWithdraw,
}: {
  balance: bigint;
  onWithdraw: (amount: bigint) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const { busy, error, run } = useAction();
  return (
    <form
      className="field-row"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          const amount = text ? parseAmount(text) : balance;
          if (!amount) throw new Error("Enter an amount, such as 40.");
          await onWithdraw(amount);
          setText("");
        });
      }}
    >
      <label>
        Withdraw to my wallet
        <input
          value={text}
          inputMode="decimal"
          placeholder={formatAmount(balance)}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <button disabled={busy || balance === 0n}>{busy ? "Withdrawing…" : "Withdraw"}</button>
      <Problem>{error}</Problem>
    </form>
  );
}

function StaffRow({
  tillId,
  wallet,
  member,
  currency,
}: {
  tillId: string;
  wallet: Wallet;
  member: Member;
  currency: string;
}) {
  const { busy, error, run } = useAction();
  const cap = member.daily_refund_cap;
  return (
    <li>
      <div>
        <strong>{member.name}</strong> <Address value={member.address} />
        <small>
          {member.open_shift == null ? "Off shift" : `On shift ${member.open_shift}`}. Can refund{" "}
          {formatAmount(member.refundLeft)} of {formatAmount(cap)} {currency} today.
        </small>
      </div>
      <button
        className="danger"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await send(tillAs(wallet, tillId).remove({ cashier: member.address }));
          })
        }
      >
        {busy ? "Removing…" : "Remove"}
      </button>
      <Problem>{error}</Problem>
    </li>
  );
}

function AddCashier({
  tillId,
  wallet,
  hire,
  currency,
}: {
  tillId: string;
  wallet: Wallet;
  hire?: string | null;
  currency: string;
}) {
  const [cashier, setCashier] = useState(hire ?? "");
  const [name, setName] = useState("");
  const [cap, setCap] = useState("50");
  const { busy, error, run } = useAction();

  return (
    <details open={Boolean(hire)} className="add">
      <summary>Add a cashier</summary>
      <p className="hint">1. Open this on the cashier's phone:</p>
      <QrLink link={cashierLink(tillId)} label="Link for the cashier's phone" />
      <p className="hint">2. Scan the code their phone shows, or paste its address here:</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            const limit = cap.trim() === "0" ? 0n : parseAmount(cap);
            if (limit === null) throw new Error("Enter a daily limit, such as 50.");
            await send(
              tillAs(wallet, tillId).hire({
                cashier: cashier.trim(),
                name: name.trim(),
                daily_refund_cap: limit,
                fee_money: 50_000_000n,
              }),
            );
            setCashier("");
            setName("");
          });
        }}
      >
        <label>
          Phone's address
          <input
            required
            pattern="\s*G[A-Z2-7]{55}\s*"
            title="It starts with G and has 56 letters and digits"
            value={cashier}
            spellCheck={false}
            onChange={(event) => setCashier(event.target.value)}
          />
        </label>
        <label>
          Name
          <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Can refund per day ({currency})
          <input value={cap} inputMode="decimal" onChange={(event) => setCap(event.target.value)} />
        </label>
        <button disabled={busy}>{busy ? "Adding…" : "Add cashier"}</button>
        <p className="hint">Also sends the phone 5 XLM for network fees.</p>
        <Problem>{error}</Problem>
      </form>
    </details>
  );
}
