export type CheckStatus = "CREATED" | "COMPLETED";
export type CanonicalOutcome = "CONSISTENT" | "MATERIAL_CONFLICT" | "AMBIGUOUS" | "SOURCE_UNAVAILABLE";
export type ReasonCode = "NO_MATERIAL_CONFLICT" | "LICENSE_TERMS_CONFLICT" | "COMPARISON_AMBIGUOUS" | "FETCH_FAILED";
export type ConflictCategory = "LICENSE_ID" | "PERMISSIONS" | "OBLIGATIONS" | "ATTRIBUTION";

export interface LicenseCheck {
  id: string;
  creator: string;
  projectName: string;
  representationUrl: string;
  representationFingerprint: string;
  licenseUrl: string;
  licenseFingerprint: string;
  status: CheckStatus;
  representationAvailable: boolean;
  licenseAvailable: boolean;
  canonicalOutcome: "" | CanonicalOutcome;
  conflictMask: number | bigint;
  verdict: "" | CanonicalOutcome;
  reasonCode: "" | ReasonCode;
  summary: string;
}

export interface NormalizedLicenseCheck {
  check: LicenseCheck;
  categories: ConflictCategory[];
  raw: Record<string, unknown>;
}
