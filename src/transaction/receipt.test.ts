import { describe, expect, it, vi } from "vitest";
import type { Hash } from "genlayer-js/types";
import { leaderExecutionResult, submitOnce, verifyFinalizedSuccess, waitForExistingTransaction, type TransactionClient } from "./receipt";

const hash = `0x${"1".repeat(64)}` as Hash;
function receipt(execution = "SUCCESS", status = "FINALIZED") { return { status_name: status, consensus_data: { leader_receipt: [{ mode: "leader", execution_result: execution }] } }; }
function client(overrides: Partial<TransactionClient> = {}): TransactionClient { return { getTransaction: vi.fn().mockResolvedValue(receipt()), waitForTransactionReceipt: vi.fn().mockResolvedValue(receipt()), ...overrides }; }

describe("transaction finality", () => {
  it("requires FINALIZED consensus plus leader SUCCESS", () => { expect(() => verifyFinalizedSuccess(receipt())).not.toThrow(); expect(leaderExecutionResult(receipt())).toBe("SUCCESS"); });
  it("does not treat MAJORITY_AGREE as success", () => expect(() => verifyFinalizedSuccess(receipt("SUCCESS", "MAJORITY_AGREE"))).toThrow(/FINALIZED/));
  it("stops on a finalized leader error", () => expect(() => verifyFinalizedSuccess(receipt("ERROR"))).toThrow(/leader execution failed/));
  it("polls an existing hash without any submit callback", async () => {
    const getTransaction = vi.fn().mockResolvedValue({ status_name: "PENDING" }); const wait = vi.fn().mockResolvedValue(receipt());
    await waitForExistingTransaction(client({ getTransaction, waitForTransactionReceipt: wait }), hash);
    expect(getTransaction).toHaveBeenCalledWith({ hash }); expect(wait).toHaveBeenCalledOnce();
  });
  it("submits exactly once even when receipt polling times out", async () => {
    const submit = vi.fn().mockResolvedValue(hash); const onHash = vi.fn();
    await expect(submitOnce(submit, client({ waitForTransactionReceipt: vi.fn().mockRejectedValue(new Error("timeout")) }), onHash)).rejects.toThrow("timeout");
    expect(submit).toHaveBeenCalledOnce(); expect(onHash).toHaveBeenCalledWith(hash);
  });
});
