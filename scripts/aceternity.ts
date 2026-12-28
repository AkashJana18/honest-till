//! Fetches the Aceternity UI components from their own registry into `src/aceternity`.
//!
//! Their licence lets anyone build with them but not pass on the source files, so this repository
//! does not contain them. Each file must match the hash below, which is the version that was read and
//! tested. Without the network, or if a file has changed, a plain stand-in is used and the app still works.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const REGISTRY = "https://ui.aceternity.com/registry";
const FOLDER = new URL("../src/aceternity/", import.meta.url);

const COMPONENTS = {
  "background-ripple-effect": "bdb7622e70515843fcb52ec0574fccc19c513c35d60f730968ba8361b2a6d9b2",
  "encrypted-text": "90c8efe74118294f8ddf39ced79178182946e469eec88fd4d531efc5d8e0d76b",
  "glowing-effect": "9d987ef5daada143f84daa1b51261934e4462c14ffb77303b3063575864ba0af",
  "layout-text-flip": "7eb45448a2815b4f86492cf6192ff5a9ae4c15cd995b9a70199b7f40ba5393d4",
  "moving-border": "b1cf4ffc66cc3c220383fb0904d7505265bf65ebfbec2e714763114599ea8b25",
  "spotlight-new": "7231f31ab0df6269dfcfce011af4a4b03860b7e157c1cda8c3d329e9a8f12b44",
  "text-flipping-board": "f33799e3ab6e0a407d26330853131d3332cf2c882e8bd406a8c60e0c3574830f",
};

const HEADER = "// @ts-nocheck: fetched from ui.aceternity.com by scripts/aceternity.ts. Do not commit.\n";
const STAND_IN = 'export * from "../ui/plain";\n';

const isTested = (source: string, hash: string) =>
  createHash("sha256").update(source).digest("hex") === hash;

async function download(name: string): Promise<string> {
  const response = await fetch(`${REGISTRY}/${name}.json`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`the registry answered ${response.status}`);
  const { files } = (await response.json()) as { files: { content: string }[] };
  return files[0]?.content ?? "";
}

async function install([name, hash]: [string, string]) {
  const file = new URL(`${name}.tsx`, FOLDER);
  const existing = await readFile(file, "utf8").catch(() => "");
  if (existing.startsWith(HEADER) && isTested(existing.slice(HEADER.length), hash)) return;
  try {
    const source = await download(name);
    if (!isTested(source, hash)) throw new Error("it is not the version this app was tested with");
    await writeFile(file, HEADER + source);
  } catch (error) {
    await writeFile(file, STAND_IN);
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`${name}: using the plain stand-in, because ${reason}`);
  }
}

await mkdir(FOLDER, { recursive: true });
await Promise.all(Object.entries(COMPONENTS).map(install));
