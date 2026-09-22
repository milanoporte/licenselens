import type { Hash } from "genlayer-js/types";
import type { FrozenCheckInput } from "../contract/writeAdapter";

export type WorkflowOperation = "create" | "request";
export type WorkflowStage = "idle" | "awaiting-wallet" | "wrong-network" | "ready" | "awaiting-approval" | "submitted" | "waiting-consensus" | "finalized" | "reading-state" | "created" | "completed" | "failed";
export interface WorkflowRecord {
  version: 1;
  input: FrozenCheckInput;
  createTransactionHash?: Hash;
  requestTransactionHash?: Hash;
  operation: WorkflowOperation;
  stage: WorkflowStage;
  updatedAt: number;
}

export function generateCheckId(now = Date.now(), bytes?: Uint8Array): string {
  const random = bytes ?? crypto.getRandomValues(new Uint8Array(8));
  if (!Number.isSafeInteger(now) || now < 0 || random.length !== 8) throw new Error("Unable to generate a valid check ID.");
  return `ll-${now}-${Array.from(random, (item) => item.toString(16).padStart(2, "0")).join("")}`;
}

export function isCreator(account: string | undefined, creator: string): boolean {
  return Boolean(account && account.toLowerCase() === creator.toLowerCase());
}

export function validateFrozenInput(input: FrozenCheckInput): void {
  if (!input.checkId || input.checkId !== input.checkId.trim() || input.checkId.length > 128) throw new Error("Check ID is invalid.");
  if (!input.projectName.trim() || input.projectName !== input.projectName.trim() || input.projectName.length > 200) throw new Error("Project name is required, trimmed, and at most 200 characters.");
  for (const [label, url] of [["Representation", input.representationUrl], ["License", input.licenseUrl]] as const) {
    let parsed: URL;
    try { parsed = new URL(url); } catch { throw new Error(`${label} URL must be a normalized public HTTPS URL.`); }
    if (url !== url.trim() || url.length > 2048 || /\s/.test(url) || parsed.protocol !== "https:" || parsed.username || parsed.password || !parsed.hostname) throw new Error(`${label} URL must be a normalized public HTTPS URL.`);
  }
  for (const fingerprint of [input.representationFingerprint, input.licenseFingerprint]) {
    if (!/^[0-9a-f]{64}$/.test(fingerprint)) throw new Error("Fingerprints must be 64 lowercase hexadecimal characters.");
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(input.creator)) throw new Error("Creator address is invalid.");
}
