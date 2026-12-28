import { useLayoutEffect, useSyncExternalStore } from "react";

import { Spotlight } from "./aceternity/spotlight-new";
import { CashierPage } from "./pages/cashier";
import { DemoPage } from "./pages/demo";
import { HomePage } from "./pages/home";
import { OpenShopPage } from "./pages/open-shop";
import { OwnerPage } from "./pages/owner";
import { PayPage } from "./pages/pay";
import { ErrorBoundary } from "./ui/error-boundary";
import { Notice } from "./ui/parts";

const onHashChange = (notify: () => void) => {
  addEventListener("hashchange", notify);
  return () => removeEventListener("hashchange", notify);
};

/** Two warm beams from the top corners, behind every page. */
const LIGHT = {
  gradientFirst:
    "radial-gradient(68% 69% at 55% 31%, hsl(41 90% 82% / 0.11) 0, hsl(38 80% 55% / 0.03) 50%, transparent 80%)",
  gradientSecond:
    "radial-gradient(50% 50% at 50% 50%, hsl(41 90% 82% / 0.07) 0, hsl(320 60% 60% / 0.02) 80%, transparent 100%)",
  gradientThird:
    "radial-gradient(50% 50% at 50% 50%, hsl(320 70% 80% / 0.05) 0, hsl(320 60% 55% / 0.02) 80%, transparent 100%)",
};

/** Addresses look like `#/pay/<till>?amount=...`, so any static host can serve the app. */
export function App() {
  const hash = useSyncExternalStore(onHashChange, () => location.hash);
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const [page, tillId] = path.split("/");
  const params = new URLSearchParams(query);
  useLayoutEffect(() => {
    scrollTo(0, 0); // newer browsers return a promise, which an effect must not
  }, [path]);

  return (
    <div className="app" data-page={page || "home"}>
      <div className="backdrop" aria-hidden="true">
        <Spotlight {...LIGHT} />
      </div>
      <header className="masthead">
        <a href="#/" className="brand">
          <img src="./icon.svg" alt="" width="32" height="32" /> Honest Till
        </a>
        <span className="network">Stellar testnet: practice money only</span>
      </header>
      <main>
        <ErrorBoundary key={hash}>{route(page, tillId, params)}</ErrorBoundary>
      </main>
    </div>
  );
}

function route(page: string | undefined, tillId: string | undefined, params: URLSearchParams) {
  if (!page) return <HomePage />;
  if (page === "demo") return <DemoPage />;
  if (page === "open") return <OpenShopPage />;
  if (tillId && /^C[A-Z2-7]{55}$/.test(tillId)) {
    if (page === "owner") return <OwnerPage tillId={tillId} hire={params.get("hire")} />;
    if (page === "cashier") return <CashierPage tillId={tillId} />;
    if (page === "pay") return <PayPage tillId={tillId} params={params} />;
  }
  return (
    <Notice>
      <p>
        This link is incomplete. Ask for a new one, or <a href="#/">start from the beginning</a>.
      </p>
    </Notice>
  );
}
