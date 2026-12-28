import type { ReactNode } from "react";

import { GlowingEffect } from "../aceternity/glowing-effect";
import { cn } from "./cn";

/** Light that follows the pointer round the edge of the surface it is placed in. */
export const EdgeLight = () => (
  <GlowingEffect disabled={false} spread={40} proximity={64} inactiveZone={0.01} borderWidth={2} />
);

export const Panel = ({ className, children }: { className?: string; children: ReactNode }) => (
  <section className={cn("panel", className)}>
    <EdgeLight />
    {children}
  </section>
);
