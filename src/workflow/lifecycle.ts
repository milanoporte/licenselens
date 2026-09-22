import type { Hash } from "genlayer-js/types";
import type { NormalizedLicenseCheck } from "../types";
import { readCheck } from "../contract/adapter";
import type { FrozenCheckInput } from "../contract/writeAdapter";
import { waitForExistingTransaction, type TransactionClient } from "../transaction/receipt";
import type { WorkflowRecord } from "./model";

export function verifyCreated(result: NormalizedLicenseCheck, input: FrozenCheckInput): void {
  if (result.check.status !== "CREATED") throw new Error(`Finalized readback status is ${result.check.status}, not CREATED.`);
  if (result.check.creator.toLowerCase() !== input.creator.toLowerCase()) throw new Error("Finalized record creator does not match the submitting account.");
  if (result.check.id !== input.checkId) throw new Error("Finalized record ID does not match the frozen check ID.");
}
export function verifyCompleted(result: NormalizedLicenseCheck, input: FrozenCheckInput): void {
  if (result.check.status !== "COMPLETED") throw new Error(`Finalized readback status is ${result.check.status}, not COMPLETED.`);
  if (result.check.id !== input.checkId) throw new Error("Finalized record ID does not match the frozen check ID.");
}

export async function recoverWorkflow(
  record: WorkflowRecord,
  client: TransactionClient,
  read: (id: string) => Promise<NormalizedLicenseCheck> = readCheck,
): Promise<{ hash: Hash; result: NormalizedLicenseCheck; stage: "created" | "completed" }> {
  const isRequest = Boolean(record.requestTransactionHash);
  const hash = record.requestTransactionHash ?? record.createTransactionHash;
  if (!hash) throw new Error("Recovery record has no transaction hash.");
  await waitForExistingTransaction(client, hash);
  const result = await read(record.input.checkId);
  if (isRequest) { verifyCompleted(result, record.input); return { hash, result, stage: "completed" }; }
  verifyCreated(result, record.input); return { hash, result, stage: "created" };
}

export function createSingleSubmitGuard() {
  let pending = false;
  return {
    enter(): boolean { if (pending) return false; pending = true; return true; },
    leave(): void { pending = false; },
    get pending() { return pending; },
  };
}
