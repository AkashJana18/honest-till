import { useState } from "react";

import { getConfig } from "../chain/till";
import { OwnerScreen } from "../screens/owner";
import { useLive } from "../ui/hooks";
import { Panel } from "../ui/panel";
import { Address, Notice } from "../ui/parts";
import { WalletPicker, practiceWallet, type PickedWallet } from "../ui/wallet-picker";

export function OwnerPage({ tillId, hire }: { tillId: string; hire: string | null }) {
  const config = useLive(() => getConfig(tillId), tillId, 60);
  const [wallet, setWallet] = useState<PickedWallet>(() => practiceWallet("owner"));

  if (!config.data) return <Notice>{config.error ?? "Finding the shop…"}</Notice>;
  const { owner, shop_name } = config.data;
  if (wallet.address !== owner) {
    return (
      <Panel className="page">
        <h1>{shop_name}</h1>
        <p>
          This shop belongs to <Address value={owner} />. Connect that wallet to manage it.
        </p>
        <WalletPicker role="owner" onPick={setWallet} />
      </Panel>
    );
  }
  return (
    <Panel className="page">
      <h1>{shop_name}</h1>
      <OwnerScreen {...{ tillId, wallet, hire }} />
    </Panel>
  );
}
