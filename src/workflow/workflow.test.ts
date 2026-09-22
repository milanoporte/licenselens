import { describe, expect, it, vi } from "vitest";
import type { Hash } from "genlayer-js/types";
import type { NormalizedLicenseCheck } from "../types";
import type { TransactionClient } from "../transaction/receipt";
import { createSingleSubmitGuard, recoverWorkflow } from "./lifecycle";
import { generateCheckId, isCreator, type WorkflowRecord } from "./model";
import { clearRecovery, loadRecovery, saveRecovery, withHash } from "./recovery";

class MemoryStorage implements Storage {
  values = new Map<string, string>(); get length() { return this.values.size; } clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; } key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); } setItem(key: string, value: string) { this.values.set(key, value); }
}
const createHash = `0x${"a".repeat(64)}` as Hash; const requestHash = `0x${"b".repeat(64)}` as Hash;
const input = { checkId: "ll-1-0011223344556677", projectName: "o/r", representationUrl: "https://example.com/r", representationFingerprint: "a".repeat(64), licenseUrl: "https://example.com/l", licenseFingerprint: "b".repeat(64), creator: "0x1111111111111111111111111111111111111111" };
const record: WorkflowRecord = { version: 1, input, createTransactionHash: createHash, operation: "create", stage: "waiting-consensus", updatedAt: 1 };
function result(status: "CREATED" | "COMPLETED"): NormalizedLicenseCheck { return { check: { id: input.checkId, creator: input.creator, projectName: input.projectName, representationUrl: input.representationUrl, representationFingerprint: input.representationFingerprint, licenseUrl: input.licenseUrl, licenseFingerprint: input.licenseFingerprint, status, representationAvailable: false, licenseAvailable: false, canonicalOutcome: "", conflictMask: 0, verdict: "", reasonCode: "", summary: "" }, categories: [], raw: {} }; }
function tx(): TransactionClient { const receipt = { status_name: "FINALIZED", consensus_data: { leader_receipt: [{ mode: "leader", execution_result: "SUCCESS" }] } }; return { getTransaction: vi.fn().mockResolvedValue(receipt), waitForTransactionReceipt: vi.fn().mockResolvedValue(receipt) }; }

describe("workflow persistence and recovery", () => {
  it("generates bounded collision-resistant IDs", () => expect(generateCheckId(123, new Uint8Array([0,1,2,3,4,5,6,7]))).toBe("ll-123-0001020304050607"));
  it("guards against double submission", () => { const guard = createSingleSubmitGuard(); expect(guard.enter()).toBe(true); expect(guard.enter()).toBe(false); guard.leave(); expect(guard.enter()).toBe(true); });
  it("persists transaction hashes and freezes a copy of inputs", () => { const source = { ...input }; const stored = withHash({ ...record, input: source }, "request", requestHash, 2); source.projectName = "changed"; expect(stored.requestTransactionHash).toBe(requestHash); expect(stored.input.projectName).toBe("o/r"); });
  it("restores a create hash and verifies CREATED", async () => { const read = vi.fn().mockResolvedValue(result("CREATED")); await expect(recoverWorkflow(record, tx(), read)).resolves.toMatchObject({ hash: createHash, stage: "created" }); expect(read).toHaveBeenCalledWith(input.checkId); });
  it("restores a request hash and verifies COMPLETED", async () => { const requestRecord = { ...record, operation: "request" as const, requestTransactionHash: requestHash }; await expect(recoverWorkflow(requestRecord, tx(), vi.fn().mockResolvedValue(result("COMPLETED")))).resolves.toMatchObject({ hash: requestHash, stage: "completed" }); });
  it("does not submit during timeout recovery", async () => { const client = tx(); client.getTransaction = vi.fn().mockRejectedValue(new Error("timeout")); const read = vi.fn(); await expect(recoverWorkflow(record, client, read)).rejects.toThrow("timeout"); expect(read).not.toHaveBeenCalled(); });
  it("authorizes creators case-insensitively", () => { expect(isCreator(input.creator.toUpperCase(), input.creator)).toBe(true); expect(isCreator("0x2222222222222222222222222222222222222222", input.creator)).toBe(false); });
  it("clears only the LicenseLens recovery key", () => { const storage = new MemoryStorage(); storage.setItem("other", "keep"); saveRecovery(storage, "licenselens.workflow.v1", record); clearRecovery(storage, "licenselens.workflow.v1"); expect(storage.getItem("other")).toBe("keep"); expect(loadRecovery(storage, "licenselens.workflow.v1")).toBeNull(); });
  it("persists no provider or secret material", () => { const storage = new MemoryStorage(); saveRecovery(storage, "key", record); const serialized = storage.getItem("key")!; expect(serialized).not.toMatch(/provider|private|secret|mnemonic/i); expect(loadRecovery(storage, "key")).toEqual(record); });
});
