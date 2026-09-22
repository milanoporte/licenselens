import type { CanonicalOutcome, ConflictCategory, NormalizedLicenseCheck, ReasonCode } from "../types";

const OUTCOMES = new Set<CanonicalOutcome>(["CONSISTENT", "MATERIAL_CONFLICT", "AMBIGUOUS", "SOURCE_UNAVAILABLE"]);
const REASONS = new Set<ReasonCode>(["NO_MATERIAL_CONFLICT", "LICENSE_TERMS_CONFLICT", "COMPARISON_AMBIGUOUS", "FETCH_FAILED"]);
const REQUIRED_FIELDS = [
  "id", "creator", "project_name", "representation_url", "representation_fingerprint",
  "license_url", "license_fingerprint", "status", "representation_available",
  "license_available", "canonical_outcome", "conflict_mask", "verdict", "reason_code", "summary",
] as const;

export class InvalidContractResponseError extends Error {
  readonly kind = "invalid-schema";
  constructor(message: string) { super(message); this.name = "InvalidContractResponseError"; }
}

function record(value: unknown): asserts value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InvalidContractResponseError("Contract returned a non-object check");
  }
}

function string(raw: Record<string, unknown>, key: string): string {
  if (typeof raw[key] !== "string") throw new InvalidContractResponseError(`${key} must be a string`);
  return raw[key];
}

function boolean(raw: Record<string, unknown>, key: string): boolean {
  if (typeof raw[key] !== "boolean") throw new InvalidContractResponseError(`${key} must be a boolean`);
  return raw[key];
}

function integer(raw: Record<string, unknown>, key: string): number | bigint {
  const value = raw[key];
  const valid = (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) ||
    (typeof value === "bigint" && value >= 0n);
  if (!valid) throw new InvalidContractResponseError(`${key} must be a non-negative safe integer`);
  return value as number | bigint;
}

export function decodeConflictMask(mask: number | bigint): ConflictCategory[] {
  const numeric = typeof mask === "bigint" ? mask : BigInt(mask);
  if (numeric < 0n || (numeric & ~15n) !== 0n) {
    throw new InvalidContractResponseError("conflict_mask contains unknown bits");
  }
  const categories: ConflictCategory[] = [];
  if (numeric & 1n) categories.push("LICENSE_ID");
  if (numeric & 2n) categories.push("PERMISSIONS");
  if (numeric & 4n) categories.push("OBLIGATIONS");
  if (numeric & 8n) categories.push("ATTRIBUTION");
  return categories;
}

const EXPECTED_REASON: Record<CanonicalOutcome, ReasonCode> = {
  CONSISTENT: "NO_MATERIAL_CONFLICT",
  MATERIAL_CONFLICT: "LICENSE_TERMS_CONFLICT",
  AMBIGUOUS: "COMPARISON_AMBIGUOUS",
  SOURCE_UNAVAILABLE: "FETCH_FAILED",
};

export function normalizeLicenseCheck(value: unknown): NormalizedLicenseCheck {
  record(value);
  for (const key of REQUIRED_FIELDS) {
    if (!(key in value)) throw new InvalidContractResponseError(`Missing required field: ${key}`);
  }
  const status = string(value, "status");
  if (status !== "CREATED" && status !== "COMPLETED") throw new InvalidContractResponseError(`Unknown status: ${status}`);
  const representationAvailable = boolean(value, "representation_available");
  const licenseAvailable = boolean(value, "license_available");
  const canonicalOutcome = string(value, "canonical_outcome");
  const verdict = string(value, "verdict");
  const reasonCode = string(value, "reason_code");
  const summary = string(value, "summary");
  const conflictMask = integer(value, "conflict_mask");
  const categories = decodeConflictMask(conflictMask);

  if (status === "CREATED") {
    if (representationAvailable || licenseAvailable || canonicalOutcome || verdict || reasonCode || summary || categories.length) {
      throw new InvalidContractResponseError("CREATED check has non-default result fields");
    }
  } else {
    if (!OUTCOMES.has(canonicalOutcome as CanonicalOutcome)) throw new InvalidContractResponseError(`Unknown outcome: ${canonicalOutcome}`);
    if (!REASONS.has(reasonCode as ReasonCode)) throw new InvalidContractResponseError(`Unknown reason: ${reasonCode}`);
    const outcome = canonicalOutcome as CanonicalOutcome;
    if (verdict !== outcome) throw new InvalidContractResponseError("verdict must equal canonical_outcome");
    if (reasonCode !== EXPECTED_REASON[outcome]) throw new InvalidContractResponseError("reason_code does not match canonical_outcome");
    if (outcome === "MATERIAL_CONFLICT" ? categories.length === 0 : categories.length !== 0) {
      throw new InvalidContractResponseError("conflict_mask does not match canonical_outcome");
    }
    const unavailable = !representationAvailable || !licenseAvailable;
    if (unavailable !== (outcome === "SOURCE_UNAVAILABLE")) {
      throw new InvalidContractResponseError("source availability does not match canonical_outcome");
    }
  }

  return {
    check: {
      id: string(value, "id"), creator: string(value, "creator"), projectName: string(value, "project_name"),
      representationUrl: string(value, "representation_url"), representationFingerprint: string(value, "representation_fingerprint"),
      licenseUrl: string(value, "license_url"), licenseFingerprint: string(value, "license_fingerprint"),
      status, representationAvailable, licenseAvailable,
      canonicalOutcome: canonicalOutcome as NormalizedLicenseCheck["check"]["canonicalOutcome"], conflictMask,
      verdict: verdict as NormalizedLicenseCheck["check"]["verdict"], reasonCode: reasonCode as NormalizedLicenseCheck["check"]["reasonCode"], summary,
    },
    categories,
    raw: value,
  };
}
