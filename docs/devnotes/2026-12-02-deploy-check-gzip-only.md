# Deploy check: ask pare.gg for gzip only

Date: 2026-12-02 · Branch: `fix/deploy-check-gzip-only`

## Why

Both deploys of `9adb3c9` (the Leans inline props change) rolled back at the same check:
`✗ https://pare.gg/api/live/scoreboard?week=1 → not JSON`. All the 127.0.0.1 checks passed, and so did
pare.gg's health check.

Root cause: `verify_live_json` sent `Accept-Encoding: gzip, br`. Cloudflare answers that with Brotli
(`content-encoding: br`). The Mac mini uses macOS's built-in `/usr/bin/curl` 8.7.1, whose features list
zlib but not Brotli, so curl couldn't decode the body and exited 56. The script then reported "not JSON".
It was reproduced from the Mac against the **old** live build:

| Accept-Encoding | result |
|---|---|
| `gzip` | 200, JSON, exit 0 |
| `br` | exit 56 |
| `gzip, br` | exit 56 |

So every forward deploy would have rolled back, not only this one. Browsers decode Brotli themselves, so
users were never affected.

## What changed

- `scripts/deploy.sh` `verify_live_json`: the header is now `Accept-Encoding: gzip`, with a comment saying why.
  The check exists to catch a body that is still gzip after decoding
  (`docs/devnotes/2026-11-26-live-double-gzip.md`). Asking for gzip only still tests that.

## Verified

- Reproduced the fault and the working header from the Mac (table above).
- The deploy of this commit (which also carries `9adb3c9`) passes the check, and `/api/health` shows the new commit.

## Risks / open

- The Brotli path through Cloudflare is no longer checked at deploy time. It's handled end to end by Cloudflare and the browser,
  so the risk is low. If we ever want that check back, install Homebrew curl (it includes Brotli) and call it by its full path.
