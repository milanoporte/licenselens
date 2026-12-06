import { CONFIG } from "../config";
export function parseCheckIds(input: string): string[] { const ids = [...new Set(input.split(/[\s,]+/).filter(Boolean))]; if (!ids.length) throw new Error("Enter at least one check ID."); if (ids.length > 10) throw new Error("At most 10 checks per report."); if (ids.some(id => id.length > 128 || /[\u0000-\u001f]/.test(id))) throw new Error("Invalid check ID."); return ids; }
export function shareUrl(base: string, ids: string[]): string { const url = new URL(base); url.searchParams.set("checks", parseCheckIds(ids.join(",")).join(",")); url.searchParams.set("chain", String(CONFIG.chainId)); url.searchParams.set("contract", CONFIG.contractAddress); return url.href; }
export function idsFromUrl(value: string): string[] { const url = new URL(value); if (!url.searchParams.has("checks")) return []; if (url.searchParams.get("chain") !== String(CONFIG.chainId) || url.searchParams.get("contract")?.toLowerCase() !== CONFIG.contractAddress.toLowerCase()) throw new Error("Shared report network or contract does not match this deployment."); return parseCheckIds(url.searchParams.get("checks")!); }

import type { NormalizedLicenseCheck } from "../types";
import { readCheck } from "../contract/adapter";
export interface ReportRow { id: string; result?: NormalizedLicenseCheck; error?: string; }
export async function readReport(ids: string[], reader: (id: string) => Promise<NormalizedLicenseCheck> = readCheck): Promise<ReportRow[]> {
 const rows: ReportRow[] = [];
 for (const id of parseCheckIds(ids.join(","))) { try { const result = await reader(id); if (result.check.id !== id) throw new Error("Returned check ID mismatch."); rows.push({id, result}); } catch (error) { rows.push({id, error: error instanceof Error ? error.message : "Read failed."}); } }
 return rows;
}
export function reportJson(rows: ReportRow[], generatedAt = new Date().toISOString()): string { return JSON.stringify({schema:"licenselens.report.v1", generatedAt, network:{chainId:CONFIG.chainId, contract:CONFIG.contractAddress, rpc:CONFIG.rpcUrl, finality:"LATEST_FINAL"}, notice:"Exported snapshot; re-read shared IDs to verify. URL fingerprints are not content hashes. Not legal advice.", rows}, (_, value) => typeof value === "bigint" ? value.toString() : value, 2); }
function csvCell(value: unknown): string { let text = String(value ?? ""); if (/^[\s]*[=+@-]/.test(text)) text = String.fromCharCode(39) + text; return String.fromCharCode(34) + text.replaceAll(String.fromCharCode(34), String.fromCharCode(34,34)) + String.fromCharCode(34); }
export function reportCsv(rows: ReportRow[]): string { const lines: unknown[][] = [["check_id","project","status","outcome","reason","categories","summary","error","chain_id","contract"]]; for (const row of rows) { const c=row.result?.check; lines.push([row.id,c?.projectName,c?.status,c?.canonicalOutcome,c?.reasonCode,row.result?.categories.join("; "),c?.summary,row.error,CONFIG.chainId,CONFIG.contractAddress]); } return lines.map(line => line.map(csvCell).join(",")).join("\r\n"); }
