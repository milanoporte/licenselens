import { useState } from "react";
import { idsFromUrl, parseCheckIds, readReport, reportCsv, reportJson, shareUrl, type ReportRow } from "./report";
function initialInput() { try { return idsFromUrl(window.location.href).join(", "); } catch { return ""; } }
export function ReportPanel() {
 const [input,setInput]=useState(initialInput); const [error,setError]=useState(function(){try{idsFromUrl(window.location.href);return "";}catch(e){return e instanceof Error ? e.message : "Invalid report link.";}}); const [rows,setRows]=useState<ReportRow[]>([]); const [busy,setBusy]=useState(false); const [link,setLink]=useState(""); const [generatedAt,setGeneratedAt]=useState("");
 async function run() { setError(""); setLink(""); setRows([]); try { const ids=parseCheckIds(input); setBusy(true); const result=await readReport(ids); setRows(result); setGeneratedAt(new Date().toISOString()); setLink(shareUrl(window.location.href,ids)); } catch(e) { setError(e instanceof Error ? e.message : "Report failed."); } finally {setBusy(false);} }
 function download(format: "json" | "csv") { const content=format === "json" ? reportJson(rows,generatedAt) : reportCsv(rows); const url=URL.createObjectURL(new Blob([content],{type:format === "json" ? "application/json" : "text/csv;charset=utf-8"})); const a=document.createElement("a"); a.href=url; a.download=`licenselens-report.${format}`; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000); }
 return (<section id="reports">
 <div className="section-heading"><div><p className="step">04 / Read-only evidence</p><h2>Compare finalized checks</h2></div><p>No wallet or signature required</p></div>
 <p>Compare up to 10 existing checks at LATEST_FINAL. Failed reads remain visible.</p>
 <label htmlFor="report-ids">Check IDs (one per line or comma-separated)</label>
 <textarea id="report-ids" rows={4} maxLength={1400} value={input} disabled={busy} onChange={e => setInput(e.target.value)} />
 <div className="report-actions"><button type="button" disabled={busy} onClick={() => void run()}>{busy ? "Reading finalized records..." : "Build comparison report"}</button><button type="button" className="secondary" disabled={busy} onClick={() => setInput("ll-lobehub-pkg-20261204, ll-llamacpp-readme-20261204")}>Load example IDs</button></div>
 {error ? <p className="error" role="alert">{error}</p> : null}
 {rows.length ? <div aria-live="polite"><p>{rows.filter(r => r.result).length} / {rows.length} records read. Snapshot: {generatedAt}</p>
 <div className="report-actions"><button type="button" onClick={() => download("json")}>Download JSON</button><button type="button" onClick={() => download("csv")}>Download CSV</button></div>
 <label>Share read-only report<input readOnly value={link} onFocus={e => e.currentTarget.select()} /></label>
 <p className="privacy-note">The link contains IDs, chain and contract only. Recipients explicitly re-read current finalized state; exports are snapshots, not signed proofs. URL fingerprints identify URLs, not fetched content. Not legal advice.</p>
 <div className="report-grid">{rows.map(row => <article className="report-item" key={row.id}><h3>{row.result?.check.projectName ?? row.id}</h3><code>{row.id}</code>{row.error ? <p className="error">{row.error}</p> : <div><p><strong>{row.result?.check.canonicalOutcome || "PENDING"}</strong> / {row.result?.check.status}</p><p>{row.result?.check.reasonCode}</p><p>{row.result?.check.summary}</p><p>Conflict categories: {row.result?.categories.join(", ") || "None"}</p><a href={row.result?.check.representationUrl} target="_blank" rel="noreferrer">Representation source</a>{ " / " }<a href={row.result?.check.licenseUrl} target="_blank" rel="noreferrer">License source</a></div>}</article>)}</div></div> : null}
 </section>);
}
