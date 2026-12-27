# cron-multitz-collision-cli

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![Node.js >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-informational.svg)
![Network: Offline](https://img.shields.io/badge/network-offline%20local-black.svg)

Zero-dependency Node.js (ESM) CLI to parse 5-field POSIX cron expressions, render upcoming runs across 5 IANA timezones (`UTC`, `America/New_York`, `America/Los_Angeles`, `Europe/London`, `Asia/Tokyo`) via native `Intl.DateTimeFormat`, and detect same-minute job collisions over a configurable window.

- **Interactive Browser Tool (`$0.00 USD`):** [CronScope MV3 — Offline POSIX Cron Parser, 5-TZ Matrix & Collision Auditor](https://tools.universomaoai.com/tools/cronscope-mv3/)

## Quickstart

```bash
git clone https://github.com/maicolortz/cron-multitz-collision-cli.git
cd cron-multitz-collision-cli
node --test

# Audit 4 synthetic overlapping UTC jobs over 24 hours
node bin/cli.mjs --demo

# JSON report output
node bin/cli.mjs --demo --json

# Preview a single expression across 5 timezones
node bin/cli.mjs --expr "0 */6 * * *" --count 4
```

## Worked Output (`node bin/cli.mjs --demo`)

| Metric | Value | Details |
| :--- | ---: | :--- |
| Window | `2026-12-27T00:00:00.000Z` | `24h` scan across `4` scheduled jobs |
| Collision ticks | `4` | Max concurrent overlap: `3` jobs |
| 24h run counts | `56` total runs | `db-backup=4`, `billing-rollup=2`, `etl-sync=48`, `cache-warm=2` |
| `00:00Z` collision | `NY 2026-12-26 19:00` | `TYO 2026-12-27 09:00` · `[db-backup, billing-rollup, etl-sync]` |
| `06:00Z` collision | `NY 2026-12-27 01:00` | `TYO 2026-12-27 15:00` · `[db-backup, etl-sync, cache-warm]` |

## Browser Tool & Offline Pro Pack (Explicit USD)

| Edition | Pricing (One-Time USD) | Included Capabilities |
| :--- | :--- | :--- |
| **MIT Open-Source CLI (`this repo`)** | `$0.00 USD` | POSIX 5-field parsing, 5-TZ run matrix, 24h collision audit |
| **Local Browser Tool** | `$0.00 USD` | Interactive cron parser, humanizer, 5-TZ matrix & collision checker |
| **CronScope MV3 Pro Pack** | `$14.99 USD` | Offline MV3 extension bundle (Chrome/Edge/Firefox) |

- Open the browser tool or review the Pro Pack: [https://tools.universomaoai.com/tools/cronscope-mv3/](https://tools.universomaoai.com/tools/cronscope-mv3/)

## License

MIT License. See [LICENSE](./LICENSE).
