import { useState } from "react";

import { fund } from "../chain/accounts";
import { USDC, XLM } from "../chain/network";
import { openShop } from "../chain/till";
import { useAction } from "../ui/hooks";
import { EdgeLight, Panel } from "../ui/panel";
import { Problem } from "../ui/parts";
import { WalletPicker, type PickedWallet } from "../ui/wallet-picker";

export function OpenShopPage() {
  const [owner, setOwner] = useState<PickedWallet | null>(null);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USDC");
  const [days, setDays] = useState("7");
  const { busy, error, run } = useAction();

  if (!owner) {
    return (
      <Panel className="page">
        <h1>Open a shop</h1>
        <p>First, choose the wallet that will own it.</p>
        <WalletPicker role="owner" onPick={setOwner} />
      </Panel>
    );
  }
  return (
    <form
      className="page panel"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          if (owner.practice) await fund(owner.address);
          const shop = await openShop(owner, {
            shopName: name.trim(),
            currency: currency === "XLM" ? XLM : USDC,
            refundWindowSeconds: Number(days) * 86_400,
          });
          location.hash = `#/owner/${shop.value}`;
        });
      }}
    >
      <EdgeLight />
      <h1>Open a shop</h1>
      <label>
        Shop name
        <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Currency
        <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
          <option value="USDC">USDC (digital dollars)</option>
          <option value="XLM">XLM</option>
        </select>
      </label>
      <label>
        Cashiers can refund a sale for this many days
        <input
          type="number"
          min={0}
          max={90}
          required
          value={days}
          onChange={(event) => setDays(event.target.value)}
        />
      </label>
      <button className="big" disabled={busy}>
        {busy ? "Opening…" : "Open the shop"}
      </button>
      <p className="hint">These rules are final. No one can change them later, including us.</p>
      <Problem>{error}</Problem>
    </form>
  );
}
