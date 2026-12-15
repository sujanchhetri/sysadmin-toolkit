<div align="center">

# 🧰 sysadmin-toolkit

**Ten small sysadmin tools in one page. Everything runs in your browser, so nothing you type is sent anywhere.**

[![Live site](https://img.shields.io/badge/live-sujanchhetri.github.io%2Fsysadmin--toolkit-3dff9a?style=for-the-badge&labelColor=0d1218)](https://sujanchhetri.github.io/sysadmin-toolkit/)

![Rust](https://img.shields.io/badge/Rust-page%20builder-000?logo=rust)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/hosted%20on-GitHub%20Pages-222?logo=github)
![Check](https://github.com/sujanchhetri/sysadmin-toolkit/actions/workflows/check.yml/badge.svg)
![Visitors](https://hits.sh/sujanchhetri.github.io/sysadmin-toolkit.svg?label=visitors&color=3dff9a)

<img src="assets/preview-desktop.png" alt="sysadmin-toolkit on desktop" width="720">

</div>

## The tools

| | Tool | Stands in for | What it does |
| --- | --- | --- | --- |
| Network | [Subnet calculator](https://sujanchhetri.github.io/sysadmin-toolkit/#subnet) | `ipcalc` | Network, broadcast, mask, wildcard, host range and usable hosts for any IPv4 CIDR or netmask. Shows the 32 bits and splits the block into smaller subnets. Handles /31 and /32 properly (RFC 3021). |
| | [HTTP status codes](https://sujanchhetri.github.io/sysadmin-toolkit/#http) | `curl -I` | 43 codes with what each means and where to look first, including nginx's 499 and Cloudflare's 52x. |
| Files | [chmod calculator](https://sujanchhetri.github.io/sysadmin-toolkit/#chmod) | `chmod` | Checkboxes, octal and `ls -l` form kept in sync, setuid/setgid/sticky, and symbolic changes like `u+x,go-w` or `o=g` applied the way chmod does. |
| | [Byte size converter](https://sujanchhetri.github.io/sysadmin-toolkit/#bytes) | `numfmt` | GB vs GiB side by side, bits, and transfer time at 10 Mbit/s to 10 Gbit/s. Reads `10G` the way `ls -h` prints it. |
| Time | [Cron explainer](https://sujanchhetri.github.io/sysadmin-toolkit/#cron) | `crontab -e` | Plain-English description and the next six runs, in your time zone or UTC. Lists, ranges, steps, names, macros, and cron's day-of-month *or* day-of-week rule. |
| | [Unix time converter](https://sujanchhetri.github.io/sysadmin-toolkit/#epoch) | `date +%s` | Seconds, ms, µs or ns (detected by length) or a date in; ISO 8601 UTC and local, RFC 2822 and relative time out. Live clock. |
| Encoding | [Encoder / decoder](https://sujanchhetri.github.io/sysadmin-toolkit/#encode) | `base64` | Base64, Base64URL, URL encoding and hex, both ways, UTF-8 safe. Spots JWTs and shows their header and payload. |
| | [Hash generator](https://sujanchhetri.github.io/sysadmin-toolkit/#hash) | `sha256sum` | SHA-1/256/384/512 of text or a dropped file (up to 2 GB, read locally), with a "paste the published checksum" match check. |
| Generators | [Password generator](https://sujanchhetri.github.io/sysadmin-toolkit/#password) | `pwgen` | `crypto.getRandomValues` with rejection sampling (no modulo bias), one of each chosen set guaranteed, look-alikes optional, entropy in bits. |
| | [UUID generator](https://sujanchhetri.github.io/sysadmin-toolkit/#uuid) | `uuidgen` | v4 or time-ordered v7 in bulk, and an inspector that reads the version, variant and embedded time of v1, v6 and v7. |

Search with <kbd>/</kbd>, filter by category, and deep-link any tool with `#id`. Every result has a copy button. On phones the panels stack and the result tables reflow.

<p align="center"><img src="assets/preview-mobile.png" alt="Mobile view" width="260"></p>

## How it's built

```
data/tools.toml          ← the tools: id, name, command, category, blurb, search keywords
data/http-status.toml    ← the HTTP status table
templates/page.html      ← layout and styles, with {{PLACEHOLDER}} slots
templates/tools/*.html   ← one markup file per tool
src/                     ← Rust builder: validates the data, writes index.html (supports --check)
ts/lib/*.ts              ← the tool logic as pure functions (no DOM), unit-tested
ts/tools/*.ts            ← wires each tool's inputs to its logic
assets/js/               ← compiled JavaScript (committed, served by Pages)
tests/*.test.mjs         ← node:test suites for ts/lib
```

- **The builder refuses a broken page.** Unknown categories, repeated ids, a tool without a markup file (or a markup file without a tool), HTTP codes out of order, or an unfilled `{{PLACEHOLDER}}` all stop the build with a clear message.
- **The logic is tested apart from the page.** Subnet edge cases (/0, /31, /32, bad masks), chmod round-trips and symbolic changes, cron parsing, descriptions and next runs (leap days, impossible dates, the day-of-month/day-of-week OR rule), byte units, timestamps, every encoding round-trip with non-ASCII text, password fairness and UUID layouts are checked against known answers, including the RFC 9562 example UUID.
- **CI** (`check.yml`) compiles the TypeScript, confirms the committed JavaScript and `index.html` are current, and runs both test suites.
- **No runtime dependencies.** The page loads its own scripts, Google Fonts and a visitor counter. Nothing you enter leaves the tab.

## Add a tool

1. Add a `[[tool]]` block to [`data/tools.toml`](data/tools.toml).
2. Create `templates/tools/<id>.html` with its inputs and outputs.
3. Put the logic in `ts/lib/<name>.ts` (with tests in `tests/`), wire it up in `ts/tools/<id>.ts`, and start it from `ts/main.ts`.
4. Build and commit:

   ```bash
   npm run build && npm test
   cargo run --release
   git add -A && git commit -m "Add <tool>"
   ```

## Run locally

```bash
npm ci && npm run build       # TypeScript → assets/js
npm test                      # logic tests
cargo run --release           # → index.html
cargo test --release          # builder tests
python3 -m http.server 8000   # open http://localhost:8000
```

The page uses ES modules, and the hash tool needs a secure context, so serve it on `localhost` rather than opening the file.

## Part of a series

One of six sysadmin-themed sites: [site-status](https://github.com/sujanchhetri/site-status) · **sysadmin-toolkit** · [outage-timeline](https://github.com/sujanchhetri/outage-timeline) · [self-hosting-atlas](https://github.com/sujanchhetri/self-hosting-atlas) · [linux-command-trainer](https://github.com/sujanchhetri/linux-command-trainer) · [ports-protocols-explorer](https://github.com/sujanchhetri/ports-protocols-explorer)

## Credits

Built by [Sujan Chhetri](https://github.com/sujanchhetri) · [Najus Digital](https://najusdigital.com).

Licensed under [MIT](LICENSE).
