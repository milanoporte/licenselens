import { describe, expect, it, vi } from "vitest";
import { discoverSources, DiscoveryError, fingerprintUrl } from "./discoverSources";
import { parseGitHubRepository } from "./parseRepository";

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("GitHub repository parsing", () => {
  it.each([
    ["https://github.com/owner/repository", { owner: "owner", repository: "repository" }],
    ["https://github.com/owner/repository/", { owner: "owner", repository: "repository" }],
    ["https://github.com/a-b/repo.js", { owner: "a-b", repository: "repo.js" }],
  ])("accepts %s", (url, expected) => expect(parseGitHubRepository(url)).toEqual(expected));

  it.each([
    "http://github.com/owner/repo", "https://gitlab.com/owner/repo", "https://github.com/owner",
    "https://github.com/owner/repo/issues", "https://github.com/owner/repo/tree/main", "https://user@github.com/owner/repo",
    "https://github.com/owner!/repo", "https://github.com/owner/repo?tab=readme",
  ])("rejects unsupported URL %s", (url) => expect(() => parseGitHubRepository(url)).toThrow());
});

describe("GitHub discovery", () => {
  it("discovers metadata, README, and license download URLs", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply(200, { full_name: "milanoporte/offertermscheck", default_branch: "main" }))
      .mockResolvedValueOnce(reply(200, { download_url: "https://raw.githubusercontent.com/o/r/main/README.md" }))
      .mockResolvedValueOnce(reply(200, { download_url: "https://raw.githubusercontent.com/o/r/main/LICENSE" }));
    await expect(discoverSources("https://github.com/milanoporte/offertermscheck", fetcher)).resolves.toEqual({
      projectName: "milanoporte/offertermscheck", defaultBranch: "main",
      representationUrl: "https://raw.githubusercontent.com/o/r/main/README.md",
      licenseUrl: "https://raw.githubusercontent.com/o/r/main/LICENSE",
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("reports a missing README", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(reply(200, { full_name: "o/r", default_branch: "main" })).mockResolvedValueOnce(reply(404, {}));
    await expect(discoverSources("https://github.com/o/r", fetcher)).rejects.toMatchObject({ kind: "missing-readme" });
  });
  it("reports a missing license", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(reply(200, { full_name: "o/r", default_branch: "main" })).mockResolvedValueOnce(reply(200, { download_url: "https://example.com/readme" })).mockResolvedValueOnce(reply(404, {}));
    await expect(discoverSources("https://github.com/o/r", fetcher)).rejects.toMatchObject({ kind: "missing-license" });
  });
  it.each([[404, "not-found"], [403, "rate-limit"], [429, "rate-limit"]])("classifies HTTP %s", async (status, kind) => {
    await expect(discoverSources("https://github.com/o/r", vi.fn().mockResolvedValue(reply(status, {})))).rejects.toMatchObject({ kind });
  });
  it("normalizes a network failure", async () => {
    await expect(discoverSources("https://github.com/o/r", vi.fn().mockRejectedValue(new TypeError("fetch failed")))).rejects.toBeInstanceOf(DiscoveryError);
    await expect(discoverSources("https://github.com/o/r", vi.fn().mockRejectedValue(new TypeError("fetch failed")))).rejects.toMatchObject({ kind: "network" });
  });
  it("rejects incomplete metadata", async () => {
    await expect(discoverSources("https://github.com/o/r", vi.fn().mockResolvedValue(reply(200, { full_name: "o/r" })))).rejects.toMatchObject({ kind: "incomplete" });
  });
});

describe("URL fingerprints", () => {
  it("is deterministic SHA-256 over the exact UTF-8 string", async () => {
    await expect(fingerprintUrl("https://example.com")).resolves.toBe("100680ad546ce6a577f42f52df33b4cfdca756859e664b8d7de329b150d09ce9");
  });
  it("does not trim the URL before hashing", async () => {
    expect(await fingerprintUrl("https://example.com ")).not.toBe(await fingerprintUrl("https://example.com"));
  });
});
