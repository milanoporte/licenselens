import { type FormEvent, useEffect, useState } from "react";
import { CONFIG, shortenAddress } from "./config";
import { fingerprintUrl, discoverSources, DiscoveryError, validatePublicHttpsUrl } from "./github/discoverSources";
import type { NormalizedLicenseCheck } from "./types";
import { useReadCheck } from "./contract/useReadCheck";
import { useWallet } from "./wallet/wallet";
import { useLicenseWorkflow } from "./workflow/useLicenseWorkflow";
import { ReportPanel } from "./reports/ReportPanel";
import { isCreator } from "./workflow/model";

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} rel="noreferrer" target="_blank">{children}<span aria-hidden="true"> ↗</span></a>;
}

function useFingerprint(value: string): string {
  const [fingerprint, setFingerprint] = useState("");
  useEffect(() => {
    let active = true;
    if (!value || validatePublicHttpsUrl(value)) { setFingerprint(""); return () => { active = false; }; }
    void fingerprintUrl(value).then((result) => { if (active) setFingerprint(result); });
    return () => { active = false; };
  }, [value]);
  return fingerprint;
}

function ResultCard({ result }: { result: NormalizedLicenseCheck }) {
  const { check, categories, raw } = result;
  const rawJson = JSON.stringify(raw, (_, value) => typeof value === "bigint" ? value.toString() : value, 2);
  return <article className="result-card">
    <div className="result-title"><div><p className="eyebrow">Finalized contract record</p><h3>{check.projectName}</h3></div><span className={`outcome ${check.canonicalOutcome.toLowerCase()}`}>{check.canonicalOutcome || "PENDING"}</span></div>
    <dl className="result-grid">
      <div><dt>Status</dt><dd>{check.status}</dd></div>
      <div><dt>Representation</dt><dd>{check.representationAvailable ? "Available" : "Unavailable"}</dd></div>
      <div><dt>License</dt><dd>{check.licenseAvailable ? "Available" : "Unavailable"}</dd></div>
      <div><dt>Verdict</dt><dd>{check.verdict || "Pending"}</dd></div>
      <div><dt>Reason code</dt><dd>{check.reasonCode || "Pending"}</dd></div>
      <div><dt>Conflict mask</dt><dd>{check.conflictMask.toString()}</dd></div>
    </dl>
    <div className="categories"><span>Conflict categories</span>{categories.length ? categories.map((item) => <strong key={item}>{item}</strong>) : <em>None</em>}</div>
    {check.summary ? <p className="summary">{check.summary}</p> : null}
    <div className="source-links"><ExternalLink href={check.representationUrl}>Representation source</ExternalLink><ExternalLink href={check.licenseUrl}>License source</ExternalLink><ExternalLink href={`${CONFIG.explorerUrl}/address/${CONFIG.contractAddress}`}>Contract Explorer</ExternalLink></div>
    <details><summary>Raw keyed data</summary><pre>{rawJson}</pre></details>
  </article>;
}

function App() {
  const wallet = useWallet();
  const workflow = useLicenseWorkflow();
  const [repositoryUrl, setRepositoryUrl] = useState("https://github.com/lobehub/lobehub");
  const [projectName, setProjectName] = useState("");
  const [branch, setBranch] = useState("");
  const [representationUrl, setRepresentationUrl] = useState("");
  const [licenseUrl, setLicenseUrl] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string>();
  const [checkId, setCheckId] = useState("ll-lobehub-pkg-20261204");
  const representationFingerprint = useFingerprint(representationUrl);
  const licenseFingerprint = useFingerprint(licenseUrl);
  const read = useReadCheck();
  const frozen = Boolean(workflow.createHash);

  async function handleDiscover(event: FormEvent) {
    event.preventDefault(); setDiscovering(true); setDiscoveryError(undefined);
    try {
      const result = await discoverSources(repositoryUrl.trim());
      if (!frozen) {
        setProjectName(result.projectName); setBranch(result.defaultBranch);
        setRepresentationUrl(result.representationUrl); setLicenseUrl(result.licenseUrl);
      }
    } catch (error) {
      setDiscoveryError(error instanceof DiscoveryError || error instanceof Error ? error.message : "Source discovery failed.");
    } finally { setDiscovering(false); }
  }

  const representationError = representationUrl ? validatePublicHttpsUrl(representationUrl) : undefined;
  const licenseError = licenseUrl ? validatePublicHttpsUrl(licenseUrl) : undefined;
  const inputReady = Boolean(projectName.trim() && representationFingerprint && licenseFingerprint && !representationError && !licenseError);
  const canCreate = wallet.status === "ready" && inputReady && !frozen && !workflow.pending;
  const canRequest = workflow.stage === "created" && workflow.result?.check.status === "CREATED" && isCreator(wallet.account, workflow.result.check.creator) && wallet.status === "ready" && !workflow.pending;
  const stageLabel: Record<typeof workflow.stage, string> = {
    idle: "Ready to prepare", "awaiting-wallet": "Wallet required", "wrong-network": "Wrong network", ready: "Ready",
    "awaiting-approval": "Awaiting wallet approval", submitted: "Transaction submitted", "waiting-consensus": "Waiting for finalized consensus",
    finalized: "Transaction finalized · leader succeeded", "reading-state": "Reading LATEST_FINAL state", created: "Check created",
    completed: "Evaluation completed", failed: "Stopped with an error",
  };

  function createInput() {
    if (!wallet.account) return undefined;
    return { checkId: workflow.checkId, projectName, representationUrl, representationFingerprint, licenseUrl, licenseFingerprint, creator: wallet.account };
  }

  return <main>
    <header className="hero">
      <div><p className="eyebrow">Public license intelligence</p><h1>LicenseLens</h1><p className="lede">Discover licensing sources, create a check, run consensus, and inspect finalized LicenseConsistency results.</p></div>
      <div className="network-card"><span className="network-badge">● {CONFIG.networkName}</span><span>Chain {CONFIG.chainId}</span><ExternalLink href={`${CONFIG.explorerUrl}/address/${CONFIG.contractAddress}`}>{shortenAddress(CONFIG.contractAddress)}</ExternalLink></div>
    </header>
    <p className="wallet-status"><span className="status-dot" />{
      wallet.status === "unavailable" ? "No injected wallet detected" :
      wallet.status === "disconnected" ? "Wallet detected · not connected" :
      `${wallet.account ? shortenAddress(wallet.account) : "Wallet connected"} · ${wallet.status === "wrong-network" ? `wrong network (${wallet.chainId ?? "unknown"})` : `${CONFIG.networkName} ${CONFIG.chainId}`}`
    }</p>

    <section>
      <div className="section-heading"><div><p className="step">01</p><h2>Repository sources</h2></div><p>Public GitHub API · no token</p></div>
      <form onSubmit={(event) => void handleDiscover(event)}>
        <label htmlFor="repository">Public GitHub repository URL</label>
        <div className="inline"><input id="repository" onChange={(event) => setRepositoryUrl(event.target.value)} value={repositoryUrl} /><button disabled={discovering || frozen}>{discovering ? "Discovering…" : "Discover Sources"}</button></div>
      </form>
      {discoveryError ? <p className="error" role="alert">{discoveryError} Manual fields remain available below.</p> : null}
      {projectName ? <p className="detected"><strong>{projectName}</strong><span>Default branch: {branch}</span></p> : null}
      <div className="manual-heading"><h3>Sources & manual fallback</h3><span>Editable</span></div>
      <div className="field-grid">
        <label>Project name<input disabled={frozen} maxLength={200} onChange={(event) => setProjectName(event.target.value)} placeholder="owner/repository" value={workflow.input?.projectName ?? projectName} /></label>
        <label>Representation URL<input disabled={frozen} maxLength={2048} onChange={(event) => setRepresentationUrl(event.target.value)} placeholder="https://…/README.md" value={workflow.input?.representationUrl ?? representationUrl} />{representationError ? <small className="error">{representationError}</small> : null}</label>
        <label>Representation fingerprint<output className="fingerprint">{(workflow.input?.representationFingerprint ?? representationFingerprint) || "Generated from a valid URL"}</output></label>
        <label>License URL<input disabled={frozen} maxLength={2048} onChange={(event) => setLicenseUrl(event.target.value)} placeholder="https://…/LICENSE" value={workflow.input?.licenseUrl ?? licenseUrl} />{licenseError ? <small className="error">{licenseError}</small> : null}</label>
        <label>License fingerprint<output className="fingerprint">{(workflow.input?.licenseFingerprint ?? licenseFingerprint) || "Generated from a valid URL"}</output></label>
      </div>
      <p className="privacy-note">Only exact URL strings are fingerprinted with browser Web Crypto. Source contents are never sent by this page.</p>
    </section>

    <section>
      <div className="section-heading"><div><p className="step">02</p><h2>Read existing check</h2></div><p>LATEST_FINAL · read only</p></div>
      <form onSubmit={(event) => { event.preventDefault(); void read.submit(checkId); }}>
        <label htmlFor="check-id">Check ID</label>
        <div className="inline"><input id="check-id" maxLength={128} onChange={(event) => setCheckId(event.target.value)} value={checkId} /><button disabled={read.loading}>{read.loading ? "Reading…" : "Read Check"}</button></div>
      </form>
      <p className="examples">Verified examples:{" "}
        <button className="text-button" onClick={() => setCheckId("ll-lobehub-pkg-20261204")} type="button">lobehub/lobehub · MATERIAL_CONFLICT</button>
        <button className="text-button" onClick={() => setCheckId("ll-llamacpp-readme-20261204")} type="button">ggml-org/llama.cpp · CONSISTENT</button>
      </p>
      {read.error ? <p className="error" role="alert">{read.error}</p> : null}
      {read.result ? <ResultCard result={read.result} /> : null}
    </section>

    <section>
      <div className="section-heading"><div><p className="step">03 · PHASE E1</p><h2>Transaction lifecycle</h2></div><p>Explicit wallet actions only</p></div>
      <div className="wallet-actions">
        {wallet.status === "disconnected" ? <button disabled={wallet.busy} onClick={() => void wallet.connect()} type="button">{wallet.busy ? "Connecting…" : "Connect wallet"}</button> : null}
        {wallet.status === "wrong-network" ? <button disabled={wallet.busy} onClick={() => void wallet.switchNetwork()} type="button">Add / Switch to {CONFIG.networkName}</button> : null}
        <span>{wallet.status === "ready" ? `Ready · ${shortenAddress(wallet.account!)}` : "A connected {CONFIG.networkName} account is required for writes."}</span>
      </div>
      {wallet.error ? <p className="error">Wallet: {wallet.error}</p> : null}
      <div className="check-id-box"><div><span>Generated check ID</span><strong>{workflow.checkId}</strong></div><button className="secondary" disabled={frozen || workflow.pending} onClick={workflow.regenerate} type="button">Regenerate</button></div>
      <div className="confirmation">
        <h3>Confirm create input</h3>
        <dl>
          <div><dt>Account</dt><dd>{wallet.account ?? "Connect wallet"}</dd></div><div><dt>Network</dt><dd>{CONFIG.networkName} · {CONFIG.chainId}</dd></div>
          <div><dt>Check ID</dt><dd>{workflow.checkId}</dd></div><div><dt>Project</dt><dd>{(workflow.input?.projectName ?? projectName) || "—"}</dd></div>
          <div><dt>Representation URL</dt><dd>{(workflow.input?.representationUrl ?? representationUrl) || "—"}</dd></div><div><dt>Representation fingerprint</dt><dd>{(workflow.input?.representationFingerprint ?? representationFingerprint) || "—"}</dd></div>
          <div><dt>License URL</dt><dd>{(workflow.input?.licenseUrl ?? licenseUrl) || "—"}</dd></div><div><dt>License fingerprint</dt><dd>{(workflow.input?.licenseFingerprint ?? licenseFingerprint) || "—"}</dd></div>
        </dl>
      </div>
      <div className="future-actions">
        <button disabled={!canCreate} onClick={() => { const input = createInput(); if (input && wallet.provider) void workflow.submitCreate(input, wallet.provider); }} type="button">Create Check</button>
        <button disabled={!canRequest} onClick={() => { if (wallet.provider && wallet.account) void workflow.submitRequest(wallet.provider, wallet.account); }} type="button">Run Consensus</button>
      </div>
      <ol className="stepper"><li className={workflow.stage !== "idle" ? "active" : ""}>Wallet approval</li><li className={workflow.createHash ? "active" : ""}>Submitted</li><li className={["finalized", "reading-state", "created", "completed"].includes(workflow.stage) ? "active" : ""}>Finalized + leader success</li><li className={["created", "completed"].includes(workflow.stage) ? "active" : ""}>Verified state</li></ol>
      <p className="stage" aria-live="polite"><strong>Status:</strong> {stageLabel[workflow.stage]}{workflow.recovered ? " · recovered from local session" : ""}</p>
      {workflow.createHash ? <p className="transaction-line">Create: <span>{workflow.createHash}</span> <ExternalLink href={`${CONFIG.explorerUrl}/tx/${workflow.createHash}`}>Explorer</ExternalLink></p> : null}
      {workflow.requestHash ? <p className="transaction-line">Request: <span>{workflow.requestHash}</span> <ExternalLink href={`${CONFIG.explorerUrl}/tx/${workflow.requestHash}`}>Explorer</ExternalLink></p> : null}
      {workflow.error ? <p className="error">{workflow.error} {workflow.createHash || workflow.requestHash ? "Use recovery; do not resubmit." : ""}</p> : null}
      {workflow.stage === "failed" && (workflow.createHash || workflow.requestHash) ? <button className="secondary" onClick={workflow.retry} type="button">Resume existing transaction / readback</button> : null}
      {workflow.result?.check.status === "CREATED" && wallet.account && !isCreator(wallet.account, workflow.result.check.creator) ? <p className="error">Only the original creator {shortenAddress(workflow.result.check.creator)} can request evaluation.</p> : null}
      {workflow.result?.check.status === "COMPLETED" ? <ResultCard result={workflow.result} /> : null}
      <button className="text-button" disabled={workflow.pending} onClick={workflow.clear} type="button">Clear local session</button>
    </section>
    <ReportPanel />
    <footer><span>LicenseLens · Phase E1</span><span>Standalone contract consumer · no backend</span></footer>
  </main>;
}

export default App;
