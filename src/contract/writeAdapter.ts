import { createClient } from "genlayer-js";
import type { Hash } from "genlayer-js/types";
import { CONFIG } from "../config";
import type { Eip1193Provider } from "../wallet/eip1193";

export interface FrozenCheckInput {
  checkId: string;
  projectName: string;
  representationUrl: string;
  representationFingerprint: string;
  licenseUrl: string;
  licenseFingerprint: string;
  creator: string;
}

type WriteClient = { writeContract(args: { address: `0x${string}`; functionName: string; args: string[]; value: bigint }): Promise<unknown> };

export function createCheckArgs(input: FrozenCheckInput) {
  return [input.checkId, input.projectName, input.representationUrl, input.representationFingerprint, input.licenseUrl, input.licenseFingerprint] as const;
}

export function requestCheckArgs(checkId: string) { return [checkId] as const; }

function client(provider: Eip1193Provider, account: string): WriteClient {
  return createClient({
    chain: CONFIG.chain,
    endpoint: CONFIG.rpcUrl,
    account: account as `0x${string}`,
    provider: provider as NonNullable<Parameters<typeof createClient>[0]>["provider"],
  });
}

function hash(value: unknown): Hash {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(value)) throw new Error("Wallet returned a malformed transaction hash.");
  return value as Hash;
}

export async function createCheck(provider: Eip1193Provider, account: string, input: FrozenCheckInput): Promise<Hash> {
  return hash(await client(provider, account).writeContract({ address: CONFIG.contractAddress, functionName: "create_check", args: [...createCheckArgs(input)], value: 0n }));
}

export async function requestCheck(provider: Eip1193Provider, account: string, checkId: string): Promise<Hash> {
  return hash(await client(provider, account).writeContract({ address: CONFIG.contractAddress, functionName: "request_check", args: [...requestCheckArgs(checkId)], value: 0n }));
}
