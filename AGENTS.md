# Notes for coding agents

Honest Till is a Soroban contract (`contracts/till`) and a React app (`src`) that talks to it on
Stellar testnet. The README explains what it does and why.

## Commands

| Do this | With |
| --- | --- |
| Start the demo | `npm install && npm start`, then open `http://localhost:5173/#/demo` |
| Prove the rules on testnet | `npm run verify` (about 80 seconds, needs the internet, no keys) |
| Test the app | `npm run typecheck && npm test` |
| Test the contract | `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check` |
| Rebuild after a contract change | `npm run contract` (needs Stellar CLI 30), then upload the Wasm |

No environment variables are used. Every key is a throwaway made on first use.

## Rules of the code

- A cashier must never be able to choose where money goes. Do not add a destination to `refund`.
- Error descriptions in `contracts/till/src/types.rs` are shown to people as they are. Write them as
  plain sentences, and never renumber them.
- `src/chain/generated.ts`, `public/honest_till.wasm` and `TILL_WASM_HASH` come from
  `npm run contract`. Do not edit them by hand. A test fails if they disagree.
- `src/chain` must also run in Node, so nothing in it may import React or `@stellar/varial-sdk`,
  except `varial.ts`.
- `sale_id` is computed in both Rust and TypeScript. One test on each side pins the same value.

## Rules of the look

- One dark theme for every screen: panels on black, white for the main action, coral for refusals.
  Other colour comes only from the foil tones in `@theme` at the top of `src/style.css`. Put new
  surfaces in `Panel`, which adds the light round the edge.
- `src/aceternity` is downloaded by `scripts/aceternity.ts` when npm installs. Never commit or edit
  it: Aceternity's licence forbids passing the files on. To add a component, read its source, add its
  name and SHA-256 to the script and a stand-in to `src/ui/plain.tsx`.
- A seal is always drawn from a real hash by `src/ui/seal.tsx`. Never use one as decoration for
  something that has no id.
- Motion means something changed: a seal turns while the ledger has not answered and settles when it
  has. Keep the reduced-motion rules in `src/style.css` in step.
