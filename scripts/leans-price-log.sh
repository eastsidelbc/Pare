#!/bin/sh
# Prop price log, scheduled run (pm2 `leans-price-log`, ecosystem.config.cjs): this week + next.
# Output: .cache/leans-price-log/<season>/w<week>.jsonl (gitignored). Never commits, never goes live.
cd "$(dirname "$0")/.." || exit 1
exec npx vite-node --config vitest.config.ts scripts/leans-price-log.ts --current
