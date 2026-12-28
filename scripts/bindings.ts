//! Last step of `npm run contract`: puts the client that the Stellar CLI generated where the
//! app expects it, and records which contract build the app should deploy.
import { hash } from "@stellar/stellar-sdk";
import { readFileSync, writeFileSync } from "node:fs";

import { toHex } from "../src/chain/hex";

const HEADER = "// Generated from the contract by `npm run contract`. Do not edit.\n// @ts-nocheck\n";
const NETWORK = "src/chain/network.ts";

writeFileSync("src/chain/generated.ts", HEADER + readFileSync("target/bindings/src/index.ts", "utf8"));

const wasmHash = toHex(hash(readFileSync("public/honest_till.wasm")));
const network = readFileSync(NETWORK, "utf8");
writeFileSync(
  NETWORK,
  network.replace(/(TILL_WASM_HASH = ")[0-9a-f]{64}/, `$1${wasmHash}`),
);
console.log(`The app now deploys contract build ${wasmHash}`);
