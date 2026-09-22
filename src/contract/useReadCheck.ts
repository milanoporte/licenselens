import { useState } from "react";
import type { NormalizedLicenseCheck } from "../types";
import { CheckReadError, readCheck } from "./adapter";

export function useReadCheck() {
  const [result, setResult] = useState<NormalizedLicenseCheck>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  async function submit(id: string) {
    const normalizedId = id.trim();
    if (!normalizedId) { setError("Enter a check ID."); return; }
    setLoading(true); setError(undefined); setResult(undefined);
    try { setResult(await readCheck(normalizedId)); }
    catch (cause) {
      const failure = cause instanceof CheckReadError ? cause : new CheckReadError("rpc", "Unexpected read failure.");
      const label: Record<CheckReadError["kind"], string> = {
        "unknown-id": "Unknown check ID", "contract-error": "Contract error", rpc: "Network error", "invalid-schema": "Invalid returned schema",
      };
      setError(`${label[failure.kind]}: ${failure.message}`);
    } finally { setLoading(false); }
  }
  return { result, loading, error, submit };
}
