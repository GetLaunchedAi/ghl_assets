# Trades-Base Scripts

Idempotent Node.js scripts that build out the Trades-Base GoHighLevel snapshot
inside a sub-account via the GHL v2 API.

These scripts cover the parts of the snapshot that a Private Integration token
is allowed to create:

- Custom fields (contact + opportunity)
- Custom values (account-level)
- Tags
- Verification + a consolidated manifest export

They do **not** create workflows, calendars, or forms. The Private Integration
token does not have the OAuth scope for those endpoints. Build those manually
in the UI (or via OAuth-based imports) and reference the manifest produced by
`05-export-snapshot-config.js`.

## Prerequisites

- Node 18 or newer (uses native `fetch`)
- A `.env` file at the repo root (`ghl_assets/.env`) with:

  ```
  GHL_TOKEN=pit-...
  GHL_LOCATION_ID=...
  GHL_API_BASE=https://services.leadconnectorhq.com
  GHL_API_VERSION=2021-07-28
  ```

## Install

```
cd snapshots/trades-base/scripts
npm install
```

## Run order

The scripts can be run individually or all at once. Each is idempotent: running
it twice will not duplicate anything in GHL — existing items (matched by name)
are skipped.

```
npm run fields    # 01 — create / skip custom fields
npm run values    # 02 — create / skip custom values
npm run tags      # 03 — create / skip tags (or no-op if endpoint unsupported)
npm run verify    # 04 — diff spec vs live; exits 1 on missing required items
npm run export    # 05 — write a consolidated snapshot manifest
```

Or:

```
npm run all
```

## What each script does

| Script | Purpose |
|--------|---------|
| `01-create-custom-fields.js` | Reads `data/custom-fields.json`, lists existing fields on the location, and POSTs anything missing to `/locations/{id}/customFields`. Writes `output/custom-fields.created.json`. |
| `02-create-custom-values.js` | Reads `data/custom-values.json`, lists existing values, POSTs anything missing to `/locations/{id}/customValues`. Reports placeholders that the operator must fill in. Writes `output/custom-values.created.json`. |
| `03-create-tags.js` | Reads `data/tags.json` and POSTs each to `/locations/{id}/tags`. If the endpoint is not supported (404/501), logs a notice and exits cleanly — GHL creates tags lazily on first use, so no harm. |
| `04-verify.js` | Lists fields, values, tags, and pipelines from live API and compares against the spec. Reports missing items, extra items, placeholder values, and pipeline-stage drift. Exits non-zero if any required item is missing. |
| `05-export-snapshot-config.js` | Pulls everything together (pipeline IDs, field IDs, value IDs, tags) and writes `output/snapshot-manifest.json`. This is the file downstream tooling and manual workflow imports should reference. |

## How to verify success

```
npm run verify
```

A clean run prints `verify: PASS` and exits 0. A run with placeholders prints
warnings but still exits 0. A run with missing required items exits 1 and
prints which ones are missing.

After verification, generate the manifest:

```
npm run export
cat output/snapshot-manifest.json
```

## Token rotation

The Private Integration token has no expiry but is revocable per location. If
the operator regenerates the token:

1. Update `.env` at the repo root.
2. Re-run `npm run verify` to confirm everything still resolves.
3. The manifest already records `lastRunAt` so you can see when it was last
   built against the old token.

## Output files (gitignored by default — add as needed)

```
output/
  custom-fields.created.json   # name -> id map for fields
  custom-values.created.json   # name -> id map for values
  tags.created.json            # tag list
  snapshot-manifest.json       # consolidated manifest
```

## Quirks observed

- The `customFields` endpoint accepts `model: "contact"` or `model:
  "opportunity"` (singular). Don't use `opportunities`.
- `SINGLE_OPTIONS` and `MULTIPLE_OPTIONS` require an `options` array of
  `{ name, value }` pairs.
- The `tags` endpoint may not exist for Private Integration tokens. We treat
  404/501 as a soft success and let GHL create the tag on first use.
- 422 responses from `/customFields` come back with a useful body — the script
  prints the verbatim body so you can fix shape issues quickly.
