import { memo, useMemo, type ReactNode, type Ref } from "react";

import { bandPath, bandsOf, type Detail } from "./guilloche";

/** How far each ring moves per turn. They pass each other, like a combination lock. */
const TURNS = [36, -54, 72];

interface Props {
  /** A sale's id, or any other SHA-256 hash. */
  id: string;
  size: Detail;
  /** `turning` while the ledger has not answered. `set` rings slide into place once. */
  motion?: "still" | "turning" | "set";
  /** Moves the rings on by this many turns. */
  turn?: number;
  /** Shown in the empty middle. */
  children?: ReactNode;
  ref?: Ref<HTMLSpanElement>;
}

/** The mark of one sale. Every screen that shows the sale draws the same seal from its id. */
export const Seal = memo(function Seal({ id, size, motion = "still", turn, children, ref }: Props) {
  const rings = useMemo(
    () => bandsOf(id).map((band) => ({ ink: band.ink, path: bandPath(band, size) })),
    [id, size],
  );
  return (
    <span className={`seal ${size} ${motion}`} ref={ref}>
      {rings.map(({ ink, path }, ring) => (
        <svg
          key={ring}
          className={`strand foil-${ink}`}
          viewBox="-100 -100 200 200"
          aria-hidden="true"
          style={turn === undefined ? undefined : { transform: `rotate(${turn * TURNS[ring]!}deg)` }}
        >
          <path d={path} />
        </svg>
      ))}
      {children && <span className="seal-middle">{children}</span>}
    </span>
  );
});
