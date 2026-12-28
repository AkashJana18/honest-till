import { Button as MovingBorder } from "../aceternity/moving-border";

/** The one thing a page most wants you to do. A light runs round its edge. */
export const CallToAction = ({ href, children }: { href: string; children: string }) => (
  <MovingBorder
    as="a"
    href={href}
    borderRadius="14px"
    duration={3600}
    containerClassName="cta inline-block h-14 w-auto shrink-0 bg-white/20 p-[2px]"
    borderClassName="h-24 w-24 bg-[radial-gradient(var(--color-gold)_40%,transparent_65%)] opacity-100"
    className="border-0 bg-ink px-6 text-[1.0625rem] font-semibold text-ground transition-colors hover:bg-white"
  >
    {children}
  </MovingBorder>
);
