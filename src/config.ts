import { studionet } from "genlayer-js/chains";

const DEFAULT_ADDRESS = "0x9037892362d0e972f04104aC19C6272a114C8685";
const address = import.meta.env.VITE_LICENSE_CONSISTENCY_CONTRACT_ADDRESS ?? DEFAULT_ADDRESS;
if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error("Invalid contract address configuration");

export const CONFIG = {
  networkName: "Studionet",
  chain: studionet,
  chainId: 61_999,
  chainIdHex: "0xf22f",
  contractAddress: address as `0x${string}`,
  rpcUrl: import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio.genlayer.com/api",
  explorerUrl: import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio.genlayer.com",
  storageKey: "licenselens.workflow.v1",
  walletNetwork: {
    chainId: "0xF22F",
    chainName: "GenLayer Studio Network",
    rpcUrls: [import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio.genlayer.com/api"],
    nativeCurrency: { name: "GEN Token", symbol: "GEN", decimals: 18 },
    blockExplorerUrls: [import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio.genlayer.com"],
  },
} as const;

export function shortenAddress(value: string): string {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}
