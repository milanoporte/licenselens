import type { NormalizedLicenseCheck } from "../types";
import { readRawCheck, type ContractReader } from "./readClient";
import { InvalidContractResponseError, normalizeLicenseCheck } from "./validation";

export type ReadErrorKind = "unknown-id" | "contract-error" | "rpc" | "invalid-schema";
export class CheckReadError extends Error {
  constructor(public readonly kind: ReadErrorKind, message: string, options?: ErrorOptions) {
    super(message, options); this.name = "CheckReadError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorMessages(error: unknown, depth = 0): string[] {
  if (depth > 5 || !isRecord(error)) return typeof error === "string" ? [error] : [];
  const messages = ["message", "shortMessage", "details"]
    .map((key) => error[key]).filter((item): item is string => typeof item === "string");
  const data = isRecord(error.data) ? error.data : undefined;
  const receipt = data && isRecord(data.receipt) ? data.receipt : undefined;
  if (typeof receipt?.result === "string") {
    try { messages.push(atob(receipt.result).replace(/^[\x00-\x1f]+/, "")); } catch { /* untrusted transport data */ }
  }
  return [...messages, ...errorMessages(error.cause, depth + 1)];
}

export function classifyReadError(error: unknown): CheckReadError {
  if (error instanceof CheckReadError) return error;
  if (error instanceof InvalidContractResponseError) return new CheckReadError("invalid-schema", error.message, { cause: error });
  const messages = errorMessages(error);
  if (messages.some((message) => /check does not exist|unknown check|not found/i.test(message))) {
    return new CheckReadError("unknown-id", "No check exists with that ID.", { cause: error });
  }
  if (messages.some((message) => /contract|revert|execution|encoded/i.test(message))) {
    return new CheckReadError("contract-error", "The contract rejected the read.", { cause: error });
  }
  return new CheckReadError("rpc", "Studionet could not be reached.", { cause: error });
}

export async function readCheck(checkId: string, client?: ContractReader): Promise<NormalizedLicenseCheck> {
  try {
    const raw = await readRawCheck(checkId, client);
    const normalized = normalizeLicenseCheck(raw);
    if (normalized.check.id !== checkId) throw new InvalidContractResponseError("Returned check ID does not match the requested ID");
    return normalized;
  } catch (error) { throw classifyReadError(error); }
}
