# LicenseConsistency

A GenLayer Intelligent Contract that decides whether a software project's published license claim matches its actual `LICENSE` text, and returns a canonical verdict instead of free-form prose.

## What it stores

- `check_id` — 64-char lowercase hex fingerprint, generated client-side
- project name, representation URL + fingerprint, license URL + fingerprint
- lifecycle: `CREATED` → `COMPLETED` (one-shot, creator-only evaluation)
- result: `canonical_outcome`, `conflict_mask`, `reason_code`, `summary`

## Consensus

Validators independently fetch both public documents and judge material inconsistency across four categories: license id, permissions, obligations and attribution. The model output is constrained by contract code:

- outcome must be one of `CONSISTENT`, `MATERIAL_CONFLICT`, `AMBIGUOUS`
- `MATERIAL_CONFLICT` requires a non-zero conflict mask
- every non-conflict outcome must carry mask `0`
- unreadable, oversized or malformed inputs become `SOURCE_UNAVAILABLE`
- `reason_code` is derived from the outcome and the mask is recomputed from the category bits, never trusted from the model

## Deployment

- Network: GenLayer Studio Dev (chain id `61997`)
- Address: `0x0B405cbA29b1e038e2D9CBE431ee5C7Fc4f37c0d`

## Verified checks

| check id | case | result |
| --- | --- | --- |
| `ll-lobehub-pkg-20261204` | `package.json` declares MIT, root `LICENSE` is the LobeHub Community License | `COMPLETED` / `MATERIAL_CONFLICT` / mask `1` / `LICENSE_TERMS_CONFLICT` |
| `ll-llamacpp-readme-20261204` | README badge and root `LICENSE` both MIT | `COMPLETED` / `CONSISTENT` / mask `0` / `NO_MATERIAL_CONFLICT` |

## Limits

Published documents only. Not legal advice, and it does not decide which document controls. No dependency-tree scanning. Source text is never stored — only fingerprints and the verdict.