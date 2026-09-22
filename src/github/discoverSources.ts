import { parseGitHubRepository } from "./parseRepository";

export interface DiscoveredSources {
  projectName: string;
  defaultBranch: string;
  representationUrl: string;
  licenseUrl: string;
}

export type DiscoveryErrorKind = "not-found" | "rate-limit" | "missing-readme" | "missing-license" | "network" | "incomplete";
export class DiscoveryError extends Error {
  constructor(public readonly kind: DiscoveryErrorKind, message: string, options?: ErrorOptions) {
    super(message, options); this.name = "DiscoveryError";
  }
}

type Fetch = typeof fetch;
function object(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }

async function githubJson(url: string, fetcher: Fetch): Promise<Record<string, unknown>> {
  let response: Response;
  try { response = await fetcher(url, { headers: { Accept: "application/vnd.github+json" } }); }
  catch (cause) { throw new DiscoveryError("network", "GitHub could not be reached. Check the network or browser CORS policy.", { cause }); }
  if (response.status === 404) throw new DiscoveryError("not-found", "Repository or source was not found.");
  if (response.status === 403 || response.status === 429) {
    throw new DiscoveryError("rate-limit", "GitHub API rate limit reached. Use the manual fields or try again later.");
  }
  if (!response.ok) throw new DiscoveryError("network", `GitHub API request failed (${response.status}).`);
  let data: unknown;
  try { data = await response.json(); } catch (cause) { throw new DiscoveryError("incomplete", "GitHub returned invalid JSON.", { cause }); }
  if (!object(data)) throw new DiscoveryError("incomplete", "GitHub returned an incomplete response.");
  return data;
}

function sourceUrl(value: Record<string, unknown>): string | undefined {
  const download = value.download_url;
  const html = value.html_url;
  return typeof download === "string" && download.startsWith("https://") ? download :
    typeof html === "string" && html.startsWith("https://") ? html : undefined;
}

export async function discoverSources(repositoryUrl: string, fetcher: Fetch = fetch): Promise<DiscoveredSources> {
  const { owner, repository } = parseGitHubRepository(repositoryUrl);
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}`;
  const metadata = await githubJson(base, fetcher);
  const fullName = metadata.full_name;
  const defaultBranch = metadata.default_branch;
  if (typeof fullName !== "string" || !fullName || typeof defaultBranch !== "string" || !defaultBranch) {
    throw new DiscoveryError("incomplete", "Repository metadata is incomplete.");
  }
  let readme: Record<string, unknown>;
  try { readme = await githubJson(`${base}/readme`, fetcher); }
  catch (error) {
    if (error instanceof DiscoveryError && error.kind === "not-found") throw new DiscoveryError("missing-readme", "This repository has no resolvable README.");
    throw error;
  }
  let license: Record<string, unknown>;
  try { license = await githubJson(`${base}/license`, fetcher); }
  catch (error) {
    if (error instanceof DiscoveryError && error.kind === "not-found") throw new DiscoveryError("missing-license", "GitHub did not detect a root license file.");
    throw error;
  }
  const representationUrl = sourceUrl(readme);
  const licenseUrl = sourceUrl(license);
  if (!representationUrl || !licenseUrl) throw new DiscoveryError("incomplete", "GitHub source URLs are incomplete.");
  return { projectName: fullName, defaultBranch, representationUrl, licenseUrl };
}

export function validatePublicHttpsUrl(input: string): string | undefined {
  const value = input.trim();
  if (!value) return "URL is required.";
  if (value.length > 2_048 || /\s/.test(value)) return "Use a public HTTPS URL of at most 2,048 characters.";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) throw new Error();
  } catch { return "Use a public HTTPS URL without credentials."; }
  return undefined;
}

export async function fingerprintUrl(exactUrl: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(exactUrl));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
