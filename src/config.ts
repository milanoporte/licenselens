import { studionet } from "genlayer-js/chains";

/**
 * Studio Dev (chain 61997) is the network the GenLayer portal requires for
 * Explorer submissions. genlayer-js 1.1.8 only ships `studionet` (61999), so we
 * derive the dev chain from it and override the network-specific fields.
 */
const studioDev = {
  ...studionet,
  id: 61_997,
  name: "GenLayer Studio Devnet",
  rpcUrls: {
    default: {
      http: [import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio-dev.genlayer.com/api"],
    },
  },
  blockExplorers: {
    default: {
      name: "GenLayer Studio Dev Explorer",
      url: import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio-dev.genlayer.com",
    },
  },
  consensusMainContract: "0xb7278A61aa25c888815aFC32Ad3cC52fF24fE575",
  consensusDataContract: "0x88B0F18613Db92Bf970FfE264E02496e20a74D16",
} as const;

const DEFAULT_ADDRESS = "0x0B405cbA29b1e038e2D9CBE431ee5C7Fc4f37c0d";
const address = import.meta.env.VITE_LICENSE_CONSISTENCY_CONTRACT_ADDRESS ?? DEFAULT_ADDRESS;
if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error("Invalid contract address configuration");

export const CONFIG = {
  networkName: "Studio Dev",
  chain: studioDev,
  chainId: 61_997,
  chainIdHex: "0xf22d",
  contractAddress: address as `0x${string}`,
  rpcUrl: import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio-dev.genlayer.com/api",
  explorerUrl: import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio-dev.genlayer.com",
  storageKey: "licenselens.workflow.v2",
  walletNetwork: {
    chainId: "0xF22D",
    chainName: "GenLayer Studio Devnet",
    rpcUrls: [import.meta.env.VITE_GENLAYER_RPC_URL ?? "https://studio-dev.genlayer.com/api"],
    nativeCurrency: { name: "GEN Token", symbol: "GEN", decimals: 18 },
    blockExplorerUrls: [import.meta.env.VITE_GENLAYER_EXPLORER_URL ?? "https://explorer-studio-dev.genlayer.com"],
  },
} as const;

export function shortenAddress(value: string): string {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}