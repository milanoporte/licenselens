export interface GitHubRepository { owner: string; repository: string }

const NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,98}[A-Za-z0-9])?$/;

export function parseGitHubRepository(input: string): GitHubRepository {
  let url: URL;
  try { url = new URL(input); } catch { throw new Error("Enter a valid GitHub repository URL."); }
  if (url.protocol !== "https:") throw new Error("Repository URL must use HTTPS.");
  if (url.hostname.toLowerCase() !== "github.com") throw new Error("Repository URL must use github.com.");
  if (url.username || url.password) throw new Error("Repository URL must not contain credentials.");
  if (url.search || url.hash || url.port) throw new Error("Repository URL must not contain a port, query, or fragment.");
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) throw new Error("Use a repository root URL with only owner and repository.");
  const [owner, repository] = parts;
  if (!NAME.test(owner) || !NAME.test(repository) || owner.includes("..") || repository.includes("..")) {
    throw new Error("Repository owner or name is malformed.");
  }
  return { owner, repository };
}
