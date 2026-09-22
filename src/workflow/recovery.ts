import type { Hash } from "genlayer-js/types";
import type { WorkflowRecord, WorkflowStage } from "./model";

const HASH = /^0x[0-9a-fA-F]{64}$/;
const STAGES = new Set<WorkflowStage>(["idle", "awaiting-wallet", "wrong-network", "ready", "awaiting-approval", "submitted", "waiting-consensus", "finalized", "reading-state", "created", "completed", "failed"]);

export function saveRecovery(storage: Storage, key: string, record: WorkflowRecord): void {
  storage.setItem(key, JSON.stringify(record));
}
export function clearRecovery(storage: Storage, key: string): void { storage.removeItem(key); }
export function loadRecovery(storage: Storage, key: string): WorkflowRecord | null {
  const serialized = storage.getItem(key); if (!serialized) return null;
  try {
    const value = JSON.parse(serialized) as Partial<WorkflowRecord>;
    const input = value.input;
    if (value.version !== 1 || !input || typeof input !== "object" || typeof input.checkId !== "string" || typeof input.projectName !== "string" ||
      typeof input.representationUrl !== "string" || typeof input.representationFingerprint !== "string" || typeof input.licenseUrl !== "string" ||
      typeof input.licenseFingerprint !== "string" || typeof input.creator !== "string" || (value.operation !== "create" && value.operation !== "request") ||
      typeof value.stage !== "string" || !STAGES.has(value.stage as WorkflowStage) || typeof value.updatedAt !== "number" ||
      (value.createTransactionHash !== undefined && !HASH.test(value.createTransactionHash)) ||
      (value.requestTransactionHash !== undefined && !HASH.test(value.requestTransactionHash))) return null;
    return value as WorkflowRecord;
  } catch { return null; }
}
export function withHash(record: WorkflowRecord, operation: "create" | "request", hash: Hash, now = Date.now()): WorkflowRecord {
  return { ...record, input: { ...record.input }, operation, stage: "submitted", updatedAt: now,
    ...(operation === "create" ? { createTransactionHash: hash } : { requestTransactionHash: hash }) };
}
