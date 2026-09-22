import { TransactionStatus, type Hash } from "genlayer-js/types";

export type TransactionHash = Hash;
export interface TransactionClient {
  getTransaction(args: { hash: Hash }): Promise<unknown>;
  waitForTransactionReceipt(args: { hash: Hash; status: TransactionStatus }): Promise<unknown>;
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}
export function transactionStatus(value: unknown): string | undefined {
  const raw = object(value); const status = raw?.status_name ?? raw?.statusName;
  return typeof status === "string" ? status : undefined;
}
function leader(value: unknown): Record<string, unknown> | undefined {
  const raw = object(value); const consensus = object(raw?.consensus_data ?? raw?.consensusData);
  const receipts = consensus?.leader_receipt ?? consensus?.leaderReceipt;
  return Array.isArray(receipts) ? object(receipts.find((item) => object(item)?.mode === "leader")) : undefined;
}
export function leaderExecutionResult(value: unknown): string | undefined {
  const result = leader(value)?.execution_result ?? leader(value)?.executionResult;
  return typeof result === "string" ? result : undefined;
}
function leaderResultText(value: unknown): string | undefined {
  const result = leader(value)?.result;
  if (typeof result !== "string" || !result) return undefined;
  try { return atob(result).replace(/^[\x00-\x1f]+/, ""); } catch { return result; }
}
export class ReceiptError extends Error {
  constructor(readonly kind: "not-finalized" | "malformed" | "execution-failed", message: string) { super(message); this.name = "ReceiptError"; }
}
export function verifyFinalizedSuccess(receipt: unknown): void {
  if (transactionStatus(receipt) !== "FINALIZED") throw new ReceiptError("not-finalized", "Transaction consensus is not FINALIZED.");
  const execution = leaderExecutionResult(receipt);
  if (!execution) throw new ReceiptError("malformed", "Finalized receipt has no leader execution result.");
  if (execution !== "SUCCESS") {
    const detail = leaderResultText(receipt);
    throw new ReceiptError("execution-failed", `GenVM leader execution failed: ${execution}.${detail ? ` ${detail}` : ""}`);
  }
}
export async function waitForExistingTransaction(client: TransactionClient, hash: Hash): Promise<unknown> {
  const current = await client.getTransaction({ hash });
  const receipt = transactionStatus(current) === "FINALIZED" ? current : await client.waitForTransactionReceipt({ hash, status: TransactionStatus.FINALIZED });
  verifyFinalizedSuccess(receipt);
  return receipt;
}
export async function submitOnce(submit: () => Promise<Hash>, client: TransactionClient, onHash: (hash: Hash) => void): Promise<Hash> {
  const hash = await submit();
  onHash(hash);
  const receipt = await client.waitForTransactionReceipt({ hash, status: TransactionStatus.FINALIZED });
  verifyFinalizedSuccess(receipt);
  return hash;
}
