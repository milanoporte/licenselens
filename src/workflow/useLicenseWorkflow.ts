import { useCallback, useEffect, useRef, useState } from "react";
import type { Hash } from "genlayer-js/types";
import { CONFIG } from "../config";
import { readCheck } from "../contract/adapter";
import { createCheck, requestCheck, type FrozenCheckInput } from "../contract/writeAdapter";
import { transactionClient } from "../contract/readClient";
import type { NormalizedLicenseCheck } from "../types";
import type { Eip1193Provider } from "../wallet/eip1193";
import { submitOnce, waitForExistingTransaction } from "../transaction/receipt";
import { generateCheckId, validateFrozenInput, type WorkflowRecord, type WorkflowStage } from "./model";
import { clearRecovery, loadRecovery, saveRecovery, withHash } from "./recovery";
import { createSingleSubmitGuard, verifyCompleted, verifyCreated } from "./lifecycle";

interface State {
  checkId: string; stage: WorkflowStage; operation: "create" | "request"; input?: FrozenCheckInput;
  createHash?: Hash; requestHash?: Hash; result?: NormalizedLicenseCheck; error?: string; recovered?: boolean;
}
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

export function useLicenseWorkflow() {
  const [state, setState] = useState<State>(() => ({ checkId: generateCheckId(), stage: "idle", operation: "create" }));
  const guard = useRef(createSingleSubmitGuard());
  const recovered = useRef(false);

  const persist = useCallback((record: WorkflowRecord) => saveRecovery(localStorage, CONFIG.storageKey, record), []);
  const fail = useCallback((error: unknown) => setState((current) => ({ ...current, stage: "failed", error: message(error) })), []);

  const finishReadback = useCallback(async (input: FrozenCheckInput, operation: "create" | "request", createHash?: Hash, requestHash?: Hash) => {
    setState((current) => ({ ...current, stage: "reading-state" }));
    const result = await readCheck(input.checkId);
    if (operation === "create") verifyCreated(result, input); else verifyCompleted(result, input);
    const stage = operation === "create" ? "created" : "completed";
    const record: WorkflowRecord = { version: 1, input, operation, stage, createTransactionHash: createHash, requestTransactionHash: requestHash, updatedAt: Date.now() };
    persist(record);
    setState((current) => ({ ...current, stage, result, error: undefined, input, createHash, requestHash }));
  }, [persist]);

  const resume = useCallback(async (record: WorkflowRecord) => {
    if (!guard.current.enter()) return;
    const hash = record.requestTransactionHash ?? record.createTransactionHash;
    setState({ checkId: record.input.checkId, stage: "waiting-consensus", operation: record.requestTransactionHash ? "request" : "create", input: record.input, createHash: record.createTransactionHash, requestHash: record.requestTransactionHash, recovered: true });
    try {
      if (!hash) throw new Error("Stored recovery session has no transaction hash.");
      await waitForExistingTransaction(transactionClient, hash);
      setState((current) => ({ ...current, stage: "finalized" }));
      await finishReadback(record.input, record.requestTransactionHash ? "request" : "create", record.createTransactionHash, record.requestTransactionHash);
    } catch (error) { fail(error); }
    finally { guard.current.leave(); }
  }, [fail, finishReadback]);

  useEffect(() => {
    if (recovered.current) return; recovered.current = true;
    const record = loadRecovery(localStorage, CONFIG.storageKey);
    if (record) void resume(record);
  }, [resume]);

  const regenerate = useCallback(() => {
    if (state.createHash || guard.current.pending) return;
    setState((current) => ({ ...current, checkId: generateCheckId(), stage: "idle", error: undefined }));
  }, [state.createHash]);

  const submitCreate = useCallback(async (input: FrozenCheckInput, provider: Eip1193Provider) => {
    if (!guard.current.enter() || state.createHash) return;
    try {
      validateFrozenInput(input);
      setState((current) => ({ ...current, checkId: input.checkId, operation: "create", stage: "awaiting-approval", error: undefined }));
      let frozenRecord: WorkflowRecord | undefined;
      const hash = await submitOnce(() => createCheck(provider, input.creator, input), transactionClient, (submitted) => {
        frozenRecord = withHash({ version: 1, input: { ...input }, operation: "create", stage: "awaiting-approval", updatedAt: Date.now() }, "create", submitted);
        persist(frozenRecord);
        setState((current) => ({ ...current, input: { ...input }, createHash: submitted, stage: "waiting-consensus" }));
      });
      setState((current) => ({ ...current, stage: "finalized" }));
      await finishReadback(input, "create", hash);
    } catch (error) { fail(error); }
    finally { guard.current.leave(); }
  }, [fail, finishReadback, persist, state.createHash]);

  const submitRequest = useCallback(async (provider: Eip1193Provider, account: string) => {
    if (!state.input || !state.createHash || state.requestHash || state.stage !== "created" || !guard.current.enter()) return;
    const input = state.input;
    try {
      if (account.toLowerCase() !== input.creator.toLowerCase()) throw new Error("Only the original creator can run consensus.");
      setState((current) => ({ ...current, operation: "request", stage: "awaiting-approval", error: undefined }));
      const hash = await submitOnce(() => requestCheck(provider, account, input.checkId), transactionClient, (submitted) => {
        const record = withHash({ version: 1, input, operation: "request", stage: "awaiting-approval", createTransactionHash: state.createHash, updatedAt: Date.now() }, "request", submitted);
        persist(record);
        setState((current) => ({ ...current, requestHash: submitted, stage: "waiting-consensus" }));
      });
      setState((current) => ({ ...current, stage: "finalized" }));
      await finishReadback(input, "request", state.createHash, hash);
    } catch (error) { fail(error); }
    finally { guard.current.leave(); }
  }, [fail, finishReadback, persist, state.createHash, state.input, state.requestHash, state.stage]);

  const retry = useCallback(() => {
    if (!state.input) return;
    const record: WorkflowRecord = { version: 1, input: state.input, operation: state.requestHash ? "request" : "create", stage: state.stage, createTransactionHash: state.createHash, requestTransactionHash: state.requestHash, updatedAt: Date.now() };
    void resume(record);
  }, [resume, state]);
  const clear = useCallback(() => {
    if (guard.current.pending) return;
    clearRecovery(localStorage, CONFIG.storageKey);
    setState({ checkId: generateCheckId(), stage: "idle", operation: "create" });
  }, []);
  return { ...state, regenerate, submitCreate, submitRequest, retry, clear, pending: guard.current.pending };
}
