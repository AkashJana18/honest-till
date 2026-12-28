import { varialWallet } from "../chain/varial";
import { deviceWallet, type Wallet } from "../chain/wallet";
import { useAction } from "./hooks";
import { Problem } from "./parts";

export interface PickedWallet extends Wallet {
  /** The key is kept by this browser, for trying things out. */
  practice: boolean;
}

export const practiceWallet = (role: string): PickedWallet => ({
  ...deviceWallet(role),
  practice: true,
});

export function WalletPicker({
  role,
  onPick,
}: {
  role: string;
  onPick: (wallet: PickedWallet) => void;
}) {
  const { busy, error, run } = useAction();
  return (
    <div className="stack">
      <button
        className="big"
        disabled={busy}
        onClick={() => run(async () => onPick({ ...(await varialWallet()), practice: false }))}
      >
        {busy ? "Asking Varial…" : "Use Varial"}
      </button>
      <button className="quiet" onClick={() => onPick(practiceWallet(role))}>
        Use a practice wallet
      </button>
      <Problem>{error}</Problem>
    </div>
  );
}
