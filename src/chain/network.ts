import { Asset, Horizon, Networks, rpc } from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const PASSPHRASE = Networks.TESTNET;

/** Circle's USDC on testnet. The issuer is what makes it real, not the code. */
export const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
export const XLM = Asset.native();

/** SHA-256 of public/honest_till.wasm, which is also its id on the network. */
export const TILL_WASM_HASH = "201056f112fe3c6dab0fc53189f5a5b07faf51e80ba3fc3fe3cf8e8c5fed70c3";

/** The most a transaction may bid for inclusion, in stroops: 0.01 XLM. */
export const MAX_FEE = "100000";

export const rpcServer = new rpc.Server(RPC_URL);
export const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");

export const tokenOf = (asset: Asset) => asset.contractId(PASSPHRASE);

/** The currency behind a token address, if it is one this app knows to be genuine. */
export const assetOf = (token: string) => [USDC, XLM].find((asset) => tokenOf(asset) === token);

const EXPLORER = "https://stellar.expert/explorer/testnet";
export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const contractUrl = (id: string) => `${EXPLORER}/contract/${id}`;
export const accountUrl = (address: string) => `${EXPLORER}/account/${address}`;
