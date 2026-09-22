import { describe, expect, it } from "vitest";
import { createCheckArgs, requestCheckArgs, type FrozenCheckInput } from "./writeAdapter";

const input: FrozenCheckInput = {
  checkId: "ll-1-0011223344556677", projectName: "owner/repo", representationUrl: "https://example.com/README.md",
  representationFingerprint: "a".repeat(64), licenseUrl: "https://example.com/LICENSE", licenseFingerprint: "b".repeat(64),
  creator: "0x1111111111111111111111111111111111111111",
};
describe("LicenseConsistency write arguments", () => {
  it("orders create_check arguments exactly", () => expect(createCheckArgs(input)).toEqual([
    input.checkId, input.projectName, input.representationUrl, input.representationFingerprint, input.licenseUrl, input.licenseFingerprint,
  ]));
  it("orders request_check arguments exactly", () => expect(requestCheckArgs(input.checkId)).toEqual([input.checkId]));
});
