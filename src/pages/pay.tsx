import { useState } from "react";

import { balanceOf, buyUsdc, fund, usdcPrice } from "../chain/accounts";
import { USDC } from "../chain/network";
import { decodeQuote } from "../chain/quote";
import { CustomerScreen } from "../screens/customer";
import { useAction } from "../ui/hooks";
import { Panel } from "../ui/panel";
import { Notice, Problem } from "../ui/parts";
import { WalletPicker, type PickedWallet } from "../ui/wallet-picker";

export function PayPage({ tillId, params }: { tillId: string; params: URLSearchParams }) {
  const [wallet, setWallet] = useState<PickedWallet | null>(null);
  const quote = decodeQuote(params);
  if (!quote) return <Notice>This payment code is damaged. Ask the cashier for a new one.</Notice>;
  return (
    <Panel className="page">
      {wallet ? (
        <CustomerScreen {...{ tillId, wallet, quote }}>
          {wallet.practice && <PracticeMoney wallet={wallet} />}
        </CustomerScreen>
      ) : (
        <>
          <h1>Pay with</h1>
          <WalletPicker role="customer" onPick={setWallet} />
        </>
      )}
    </Panel>
  );
}

function PracticeMoney({ wallet }: { wallet: PickedWallet }) {
  const { busy, error, run } = useAction();
  return (
    <>
      <button
        className="quiet"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await fund(wallet.address);
            if (Number((await balanceOf(wallet.address, USDC)) ?? 0) >= 100) return;
            const price = await usdcPrice("100");
            if (price === null) throw new Error("The test network has no USDC for sale right now.");
            await buyUsdc(wallet, "100", price);
          })
        }
      >
        {busy ? "Getting practice money…" : "Get practice money"}
      </button>
      <Problem>{error}</Problem>
    </>
  );
}
