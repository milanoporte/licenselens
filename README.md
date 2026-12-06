# LicenseLens

LicenseLens is a lightweight, browser-only interface for discovering public repository licensing sources and inspecting finalized results from the independently deployed [`LicenseConsistency`](https://github.com/milanoporte/licenseconsistency) intelligent contract.

Production: [https://licenselens-gamma.vercel.app](https://licenselens-gamma.vercel.app)

This repository is the user-facing Project. It does not contain, deploy, or modify the Python contract.

## Architecture

- A Vite + React + TypeScript single page application.
- Unauthenticated GitHub REST requests resolve repository metadata, the default branch, README, and detected root license.
- Editable manual fields remain available when automatic discovery is unavailable or unsuitable.
- Browser Web Crypto computes lowercase SHA-256 fingerprints over the exact UTF-8 URL strings. LicenseLens does not fetch source contents for submission and does not send source contents to the contract.
- `genlayer-js` reads `get_check` directly from Studionet with `LATEST_FINAL`.
- A strict adapter validates every required field and lifecycle invariant in the frozen 15-field keyed result while retaining unknown raw fields for diagnostics.

There is no backend, API server, database, authentication system, analytics package, private API key, or required environment file.

## Phase E1 status

Phase E1 adds the complete wallet-backed lifecycle for `create_check` and creator-only `request_check`. Wallet access occurs only after **Connect wallet** is pressed. The page verifies Studionet, requests one transaction per explicit write action, waits for `FINALIZED` consensus and leader `SUCCESS`, then verifies the state transition with `LATEST_FINAL`.

Public workflow details and transaction hashes are saved in one versioned localStorage entry so a refresh resumes the existing transaction rather than resubmitting it. Inputs and the creator account freeze as soon as the create hash is returned. Recovery never has access to a write callback.

| Setting | Value |
| --- | --- |
| Network | GenLayer Studionet |
| Chain ID | `61999` |
| RPC | `https://studio.genlayer.com/api` |
| Explorer | `https://explorer-studio.genlayer.com` |
| Contract | `0x9037892362d0e972f04104aC19C6272a114C8685` |

Public Vite variables in [`.env.example`](.env.example) may override the contract address, RPC, and explorer for testing. The defaults above work without `.env`; all overrides are bundled public configuration and must never contain secrets.

## Local development

Requires a Node.js version supported by Vite 8.

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

The known read smoke record is `licenseconsistency-final-conflict-001`.

Live LicenseConsistency workflow:

- Check ID: `ll-1789990095371-faa497c9e3b43733`
- Create transaction: `0xf9d833723b73b0a6e1647ea7de55a062458d5a884787833162cdc636ef021eff`
- Consensus request transaction: `0xdc9dadd1a14792c02fbf369f821fd688010e44aef5d2499284ad5dbcb36b4dc4`

## GitHub discovery and fallback

Enter a canonical public repository root such as `https://github.com/owner/repository`. LicenseLens rejects non-HTTPS, non-GitHub, credential-bearing, malformed, and sub-page URLs. It then calls GitHub's public metadata, README, and license endpoints without a token. Not-found, missing source, rate-limit, incomplete response, and network/CORS failures are surfaced distinctly.

The project name and source URLs are always editable. Manual source URLs must be public HTTPS URLs without embedded credentials.

## Security model and limitations

- Reads use a fixed public contract ABI and finalized state; no wallet is needed.
- Before explicit connection, an injected EIP-1193 provider is observed passively with `eth_chainId` and `eth_accounts` only. `eth_requestAccounts` is called only by the Connect wallet button.
- Network switching is explicit. An unavailable Studionet chain (`4902`) is added using the public RPC configuration before switching.
- No private key, GitHub token, source content, or secret is stored or transmitted by LicenseLens.
- localStorage contains only frozen public inputs, public transaction hashes, workflow phase, version, and timestamp. Clear local session removes only that LicenseLens entry.
- Browser access depends on public GitHub and Studionet RPC availability and their CORS policies.
- URL fingerprints identify URL strings; they are not content digests or proof that content was fetched.
- GitHub's unauthenticated API rate limit applies.
- Wallet rejection, timeout, leader execution failure, and temporary finalized-readback failure never cause automatic resubmission.

## Phase E1 safety boundary

Local validation and browser smoke testing use mocked injected providers and never submit a contract write or request a transaction signature. A real write occurs only when a user explicitly presses an enabled Create Check or Run Consensus button and approves it in their wallet.

## Intelligent Contract

The `LicenseConsistency` contract lives in [`contracts/`](./contracts/README.md):
readable source, state design, consensus rules, and the two verified checks
(MATERIAL_CONFLICT and CONSISTENT) are documented there.

Studio Dev (chain 61997): `0x0B405cbA29b1e038e2D9CBE431ee5C7Fc4f37c0d`

## Read-only comparison reports

Section 04 compares up to ten existing check IDs with sequential LATEST_FINAL reads. It preserves input order and per-record errors, validates returned IDs, and never connects a wallet or sends transactions. Load the example IDs and build a report to compare the verified conflict and consistent control side by side.

Download JSON for normalized records, raw diagnostic fields, timestamp and network/contract provenance. CSV includes status, outcome, reason, conflict categories, summary and errors; spreadsheet formula prefixes are neutralized. Shared links include check IDs, chain and contract, not result contents. Recipients must explicitly build the report to fetch current finalized state. Exports are unsigned snapshots, not immutable proofs, and URL fingerprints are not content hashes. No legal advice.

Validation: `npm test` and `npm run build`. The report regression suite covers empty/oversized input, deduplication, network binding, partial errors, identity mismatches, bigint export, CSV injection and preservation of safe hyphenated IDs.
