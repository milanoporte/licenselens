import { describe, expect, it, vi } from "vitest";
import { TransactionHashVariant } from "genlayer-js/types";
import { CONFIG } from "../config";
import { LICENSE_CONSISTENCY_SCHEMA } from "./abi";
import { classifyReadError, readCheck } from "./adapter";

const raw = {
  id: "live", creator: "0x1111111111111111111111111111111111111111", project_name: "o/r",
  representation_url: "https://example.com/r", representation_fingerprint: "a".repeat(64), license_url: "https://example.com/l", license_fingerprint: "b".repeat(64),
  status: "COMPLETED", representation_available: true, license_available: true, canonical_outcome: "CONSISTENT", conflict_mask: 0,
  verdict: "CONSISTENT", reason_code: "NO_MATERIAL_CONFLICT", summary: "ok",
};

describe("ABI and read adapter", () => {
  it("freezes the exact three-method ABI snapshot", () => {
    expect(LICENSE_CONSISTENCY_SCHEMA).toEqual({ ctor: { params: [], kwparams: {} }, methods: {
      create_check: { params: [["check_id", "string"], ["project_name", "string"], ["representation_url", "string"], ["representation_fingerprint", "string"], ["license_url", "string"], ["license_fingerprint", "string"]], kwparams: {}, readonly: false, ret: "null", payable: false },
      request_check: { params: [["check_id", "string"]], kwparams: {}, readonly: false, ret: "dict", payable: false },
      get_check: { params: [["check_id", "string"]], kwparams: {}, readonly: true, ret: "dict" },
    }});
  });
  it("reads get_check with LATEST_FINAL", async () => {
    const client = { readContract: vi.fn().mockResolvedValue(raw) };
    await expect(readCheck("live", client)).resolves.toMatchObject({ check: { id: "live" } });
    expect(client.readContract).toHaveBeenCalledWith({ address: CONFIG.contractAddress, functionName: "get_check", args: ["live"], transactionHashVariant: TransactionHashVariant.LATEST_FINAL });
  });
  it("distinguishes an unknown ID from RPC failure", () => {
    expect(classifyReadError({ message: "check does not exist" }).kind).toBe("unknown-id");
    expect(classifyReadError(new TypeError("fetch failed")).kind).toBe("rpc");
  });
  it("decodes an encoded contract error", () => {
    const encoded = btoa("check does not exist");
    expect(classifyReadError({ data: { receipt: { result: encoded } } }).kind).toBe("unknown-id");
  });
  it("distinguishes an encoded contract rejection", () => {
    const encoded = btoa("contract execution reverted");
    expect(classifyReadError({ data: { receipt: { result: encoded } } }).kind).toBe("contract-error");
  });
  it("classifies malformed keyed data separately", async () => {
    await expect(readCheck("live", { readContract: vi.fn().mockResolvedValue({ id: "live" }) })).rejects.toMatchObject({ kind: "invalid-schema" });
  });
  it("rejects a mismatched readback ID", async () => {
    await expect(readCheck("other", { readContract: vi.fn().mockResolvedValue(raw) })).rejects.toMatchObject({ kind: "invalid-schema" });
  });
});
