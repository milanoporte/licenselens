import { describe, expect, it } from "vitest";
import { decodeConflictMask, normalizeLicenseCheck } from "./validation";

const base = {
  id: "check-1", creator: "0x1111111111111111111111111111111111111111", project_name: "owner/repo",
  representation_url: "https://example.com/readme", representation_fingerprint: "a".repeat(64),
  license_url: "https://example.com/license", license_fingerprint: "b".repeat(64), status: "COMPLETED",
  representation_available: true, license_available: true, canonical_outcome: "MATERIAL_CONFLICT",
  conflict_mask: 1, verdict: "MATERIAL_CONFLICT", reason_code: "LICENSE_TERMS_CONFLICT", summary: "Mismatch.",
};

describe("keyed contract validation", () => {
  it("parses the complete 15-field view", () => {
    const result = normalizeLicenseCheck(base);
    expect(Object.keys(base)).toHaveLength(15);
    expect(result.check.projectName).toBe("owner/repo");
    expect(result.categories).toEqual(["LICENSE_ID"]);
  });
  it("preserves unknown raw fields for diagnostics", () => {
    const result = normalizeLicenseCheck({ ...base, future_field: "kept" });
    expect(result.raw.future_field).toBe("kept");
    expect("future_field" in result.check).toBe(false);
  });
  it.each([1, 2, 4, 8, 15])("decodes known mask %s", (mask) => expect(decodeConflictMask(mask).length).toBeGreaterThan(0));
  it("rejects unknown mask bits", () => expect(() => decodeConflictMask(16)).toThrow(/unknown bits/));
  it("supports bigint masks", () => expect(decodeConflictMask(3n)).toEqual(["LICENSE_ID", "PERMISSIONS"]));
  it("rejects an invalid status", () => expect(() => normalizeLicenseCheck({ ...base, status: "RUNNING" })).toThrow(/status/));
  it("rejects outcome/reason mismatch", () => expect(() => normalizeLicenseCheck({ ...base, reason_code: "FETCH_FAILED" })).toThrow(/reason_code/));
  it("rejects derived verdict inconsistency", () => expect(() => normalizeLicenseCheck({ ...base, verdict: "AMBIGUOUS" })).toThrow(/verdict/));
  it("rejects zero mask material conflict", () => expect(() => normalizeLicenseCheck({ ...base, conflict_mask: 0 })).toThrow(/conflict_mask/));
  it("rejects a nonzero mask on consistent result", () => expect(() => normalizeLicenseCheck({ ...base, canonical_outcome: "CONSISTENT", verdict: "CONSISTENT", reason_code: "NO_MATERIAL_CONFLICT" })).toThrow(/conflict_mask/));
  it("requires SOURCE_UNAVAILABLE if either source is unavailable", () => expect(() => normalizeLicenseCheck({ ...base, representation_available: false })).toThrow(/availability/));
  it("accepts a valid unavailable-source combination", () => {
    const result = normalizeLicenseCheck({ ...base, representation_available: false, canonical_outcome: "SOURCE_UNAVAILABLE", verdict: "SOURCE_UNAVAILABLE", reason_code: "FETCH_FAILED", conflict_mask: 0 });
    expect(result.check.canonicalOutcome).toBe("SOURCE_UNAVAILABLE");
  });
  it("accepts strict CREATED defaults", () => {
    const result = normalizeLicenseCheck({ ...base, status: "CREATED", representation_available: false, license_available: false, canonical_outcome: "", verdict: "", reason_code: "", conflict_mask: 0, summary: "" });
    expect(result.check.status).toBe("CREATED");
  });
  it("rejects missing required fields", () => {
    const { summary: _, ...incomplete } = base;
    expect(() => normalizeLicenseCheck(incomplete)).toThrow(/Missing required field/);
  });
});
