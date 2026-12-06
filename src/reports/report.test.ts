import { expect, it } from "vitest";
import { parseCheckIds, idsFromUrl, shareUrl } from "./report";
it("rejects empty reports", function () { expect(function () { parseCheckIds(" "); }).toThrow(); });
it("deduplicates input", function () { expect(parseCheckIds("a,b,a")).toEqual(["a","b"]); });
it("limits report size", function () { expect(function () { parseCheckIds("a,b,c,d,e,f,g,h,i,j,k"); }).toThrow(); });
it("validates network of shared reports", function () { expect(idsFromUrl(shareUrl("https://example.com",["a","b"]))).toEqual(["a","b"]); expect(function () { idsFromUrl("https://example.com/?checks=a&chain=1"); }).toThrow(); });

import { readReport, reportJson, reportCsv } from "./report";
import { normalizeLicenseCheck } from "../contract/validation";
const fixture = normalizeLicenseCheck({id:"a",creator:"0x1111111111111111111111111111111111111111",project_name:"=unsafe,project",representation_url:"https://example.com/r",representation_fingerprint:"a".repeat(64),license_url:"https://example.com/l",license_fingerprint:"b".repeat(64),status:"COMPLETED",representation_available:true,license_available:true,canonical_outcome:"CONSISTENT",conflict_mask:0,verdict:"CONSISTENT",reason_code:"NO_MATERIAL_CONFLICT",summary:"ok"});
it("keeps partial failures and validates returned identity",async function(){const rows=await readReport(["a","bad","mismatch"],async function(id){if(id==="bad") throw new Error("offline"); return fixture;}); expect(rows.map(function(r){return r.id;})).toEqual(["a","bad","mismatch"]); expect(rows[1].error).toBe("offline"); expect(rows[2].error).toMatch(/mismatch/i);});
it("exports provenance and supports bigint",function(){fixture.raw.extra=3n; const d=JSON.parse(reportJson([{id:"a",result:fixture}],"2026-12-07T00:00:00Z")); expect(d.schema).toBe("licenselens.report.v1"); expect(d.network.chainId).toBe(61997); expect(d.rows[0].result.raw.extra).toBe("3");});
it("neutralizes CSV spreadsheet formulas",function(){const csv=reportCsv([{id:"a",result:fixture},{id:"bad",error:"@danger"}]); expect(csv).toContain(String.fromCharCode(39)+"=unsafe,project"); expect(csv).toContain(String.fromCharCode(39)+"@danger");});

it("does not alter safe hyphenated CSV IDs",function(){expect(reportCsv([{id:"safe-id",error:"plain"}])).toContain(String.fromCharCode(34)+"safe-id"+String.fromCharCode(34));});
