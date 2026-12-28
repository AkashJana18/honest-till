import { useState } from "react";

import { deviceWallet } from "../chain/wallet";
import { CashierScreen } from "../screens/cashier";
import { Panel } from "../ui/panel";

/** The cashier's key lives in this phone's browser. See `deviceWallet` for why that is fine. */
export function CashierPage({ tillId }: { tillId: string }) {
  const [wallet] = useState(() => deviceWallet("cashier"));
  return (
    <Panel className="page">
      <CashierScreen {...{ tillId, wallet }} />
    </Panel>
  );
}
