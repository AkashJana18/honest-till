//! Banknote rosettes: sine waves woven between two lobed edges. The same id always draws the same one.

export interface Band {
  /** The band's edges, as fractions of the seal's radius. */
  inner: number;
  outer: number;
  /** How many petals the edges have, how deep they are, and where they start. */
  lobes: number;
  depth: number;
  phase: number;
  /** Crossings per turn, and how many lines are woven together. */
  waves: number;
  strands: number;
  /** Which of the six foil tones, from 0 to 5. */
  ink: number;
}

const INKS = 6;
const EDGES = [
  [0.74, 0.96],
  [0.57, 0.8],
  [0.43, 0.63],
] as const;

/** Reads the shape of a seal out of a SHA-256 hash written in hex. The middle stays empty. */
export function bandsOf(id: string): Band[] {
  const bytes = Array.from({ length: 32 }, (_, at) => parseInt(id.slice(at * 2, at * 2 + 2), 16));
  if (bytes.some(Number.isNaN)) throw new Error("A seal needs 64 hex digits.");
  const inks = Array.from({ length: INKS }, (_, ink) => ink);
  return EDGES.map(([inner, outer], band) => {
    const [lobes, depth, phase, waves, strands, ink] = bytes.slice(band * 8) as number[];
    return {
      inner,
      outer,
      lobes: 5 + (lobes! % 8),
      depth: 0.012 + (depth! / 255) * 0.026,
      phase: (phase! / 255) * 2 * Math.PI,
      waves: 9 + (waves! % 16),
      strands: 6 + (strands! % 4),
      ink: inks.splice(ink! % inks.length, 1)[0]!, // three different inks
    };
  });
}

export type Detail = "small" | "medium" | "large";

/** The band as one SVG path, in a box from -100 to 100. Bigger seals have room for more lines. */
export function bandPath(band: Band, detail: Detail): string {
  const { inner, outer, lobes, depth, phase, waves } = band;
  const strands = { small: 3, medium: band.strands, large: band.strands * 2 }[detail];
  const steps = waves * (detail === "small" ? 12 : 26);
  const digits = detail === "small" ? 1 : 2;
  let path = "";
  for (let strand = 0; strand < strands; strand++) {
    const shift = (strand / strands) * 2 * Math.PI;
    for (let step = 0; step < steps; step++) {
      const angle = (step / steps) * 2 * Math.PI;
      const petal = Math.cos(lobes * angle + phase);
      const middle = (inner + outer) / 2 + depth * petal;
      const reach = ((outer - inner) / 2) * (0.76 + 0.24 * petal);
      const radius = 100 * (middle + reach * Math.sin(waves * angle + shift));
      const x = (radius * Math.cos(angle)).toFixed(digits);
      const y = (radius * Math.sin(angle)).toFixed(digits);
      path += `${step ? "L" : "M"}${x} ${y}`;
    }
    path += "Z";
  }
  return path;
}
