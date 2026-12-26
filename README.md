# ⛓️ ChainLab — learn blockchain interactively

An interactive, single-page course on blockchain and cryptocurrency. Fourteen
modules with about fifty live, hands-on demos, calculation practice and a final exam,
running entirely in your browser — no build step required, no dependencies, no real
coins.

## Run it

The project builds and serves with [Bun](https://bun.sh):

```sh
bun run dev      # dev server with hot reload  → http://localhost:3000
bun run build    # bundle + minify into dist/ (one lazy chunk per language)
bun run preview  # build, then serve dist/     → http://localhost:8000
bun test         # run the test suite in tests/
bun run i18n     # check every translation is complete and well-formed
```

`bun run dev` treats `index.html` as the bundler entrypoint, bundling its
referenced CSS/JS on the fly and hot-reloading on save. `bun run build` emits a
minified, content-hashed bundle to `dist/`; `bun run preview` serves that build
with the small Bun server in `serve.js`.

A few demos use the Web Crypto API (the SHA-256 playground, P-256 signing, and
PBKDF2/HMAC-SHA512 for seed phrases), which needs a secure context —
`localhost` qualifies, so all the commands work out of the box.

> No build is strictly required: the source is plain HTML/CSS/JS with native ES
> modules, so any static file server (`python3 -m http.server 8000`,
> `npx serve`, …) can serve `index.html` directly. Bun just adds bundling,
> minification and hot reload.

## Languages

The whole course — page text, everything the demos print, the quizzes and the
glossary — is available in **English, 中文 (Simplified Chinese), Français,
Español, Deutsch and 日本語**. Pick one from the selector in the header; the
choice is remembered, and the first visit follows the browser's language. A link
can force one with `?lang=ja`. Numbers, durations and the glossary's sort order
follow the chosen language too.

English is the source. Each other language is one catalog in `js/i18n/`,
downloaded only when that language is chosen. Text in `index.html` is keyed by a
hash of its English wording (`data-i18n="h3f9a…"`), so translating the page
never means maintaining a copy of it; text built by the demos goes through
`t("key", { vars })` with `{name}` placeholders and plural forms.
Translated markup is rebuilt from an allowlist (text plus a few inline tags such
as `<strong>` and `<code>`), never inserted as raw HTML.

Workflow, all through `bun tools/i18n.mjs`:

| Command | Does |
| --- | --- |
| `keys` | after editing `index.html`: (re)compute the `data-i18n` keys — put a bare `data-i18n` on any new element first |
| `check` | per language: strings translated, stale, and problems (changed placeholders or inline tags, forbidden markup) — fails if anything is missing |
| `export <lang> <dir>` | write the untranslated strings as numbered chunks (`en-000.tsv` …) |
| `import <lang> <dir>` | read `<lang>-000.tsv` … back in (`N. translation`, one per line) |

Adding a language means adding it to `LANGUAGES` and the loaders in
`js/core/i18n.js`, an `<option>` in the header selector, and to `LANGS` in
`tools/i18n.mjs` — then `export` and translate. `bun test` fails while any
language is incomplete.

## What's inside

| Module | Interactive demos |
| --- | --- |
| 1 · Blockchain basics | Corrupt nodes until a forged history wins the vote (51% attacks, Sybil resistance) · a three-question “do you need a blockchain?” tool |
| 2 · Hashing | Live SHA-256 with byte counts · avalanche effect as a 256-bit grid · Merkle tree with inclusion proofs · preimage vs collision hunt (the birthday bound) · commit–reveal with and without a salt |
| 3 · Blocks & the chain | Break and re-mine a 4-block chain · hash real Bitcoin headers (genesis, #1, #170, #210,000, #840,000) with SHA-256d and re-mine Satoshi’s genesis nonce · fork the chain and force a reorg |
| 4 · Mining & proof of work | Miner (difficulty 1–6) with per-block luck chart · solo-mining vs pool odds · difficulty-retarget simulator · halving supply curve |
| 5 · Keys, wallets & signatures | ECDSA sign/verify · elliptic curve y² = x³ + 7 (mod 97) with a brute-force and a baby-step giant-step discrete log · one key → Ethereum and Bitcoin addresses, with checksum typo tests · BIP-39 phrase → BIP-32/44/84 addresses · private-key recovery from a reused nonce |
| 6 · Transactions & consensus | UTXO wallet (coin selection, change, fees, double-spends) · fee-rate block builder · double-spend race (whitepaper vs exact odds, Monte Carlo) · stake-weighted proposer selection with slashing · stall or break finality |
| 7 · Ethereum & smart contracts | Token contract · function-selector/calldata encoder (Keccak-256) · EVM bytecode stepper with gas · EIP-1559 base-fee simulator · fee estimator · reentrancy (The DAO) step-through |
| 8 · NFTs & digital ownership | Mint and trade ERC-721 tokens · link rot across HTTPS / IPFS / on-chain metadata with real CIDs · marketplace approvals, royalties and a drainer scam |
| 9 · DeFi | Constant-product AMM with an x · y = k chart · sandwich attack vs slippage tolerance · impermanent-loss calculator · over-collateralized loan and liquidation |
| 10 · Zero-knowledge proofs | The magic cave · a real graph 3-colouring proof with SHA-256 commitments — play the verifier and catch a bluffer |
| 11 · Bitcoin Script & Lightning | Script stepper (P2PKH, 2-of-3 multisig, HTLC) with real signatures · payment channel with revocation and a penalty · multi-hop HTLC route with shrinking deadlines |
| 12 · Scaling & rollups | Rollup fee calculator (calldata vs blobs) · interactive fraud proof by bisection · data-availability sampling with and without erasure coding |
| 13 · Security lab | Sign-or-reject wallet requests · find the vulnerable line in five contracts · oracle manipulation with a flash loan (spot vs TWAP) · k-of-n custody planner |
| 14 · Chain analysis & incidents | Diagnose four thefts from on-chain evidence · trace 1,000 stolen ETH to exchanges, a bridge and a mixer · poison vs haircut vs FIFO taint · address clustering and the CoinJoin trap |

Every module ends with key takeaways and collapsible **“Go deeper”** sections
with protocol detail: the trilemma, length-extension attacks, version rolling
and midstates, Schnorr and the quantum question, UTXO vs accounts, forks and
finality, MEV, oracles, stablecoins, rollups, ERC-721 vs ERC-1155, flash loans,
concentrated liquidity, SNARKs vs STARKs, trusted-setup ceremonies, SegWit and Taproot,
time locks, bridges, sequencers, the Bybit theft, auditing tools, EIP-7702,
bridge tracing, mixers, the Bitfinex and Ronin cases and recovery scams.

Each module ends with two **practice problems** (fresh numbers every time, with a
hint and a worked solution) and a quiz (70% to pass; best score remembered). The
**final exam** draws 20 questions across all modules (80% to pass) and lists what to
review. Progress is saved in `localStorage`. The glossary has 80+ searchable terms.

## Project layout

```
index.html        all course content, one <section> per module
css/styles.css    design tokens (light/dark via light-dark()), layout, components
js/app.js         entry point: boots every demo
js/core/          router, theme, progress, quizzes, practice, exam, SVG charts, glossary, DOM helpers,
                  i18n (language loading, t(), translated markup)
js/demos/         one file per course module
js/lib/           pure, tested building blocks: SHA-256, Keccak-256, RIPEMD-160,
                  secp256k1/ECDSA (RFC 6979), Base58Check/Bech32/EIP-55/CIDv1,
                  BIP-39/32, Bitcoin headers, consensus maths, AMM maths, a Bitcoin
                  Script interpreter, scaling and security maths, taint and address clustering
js/data/          quiz questions, practice problems, security and forensics cases, the BIP-39 wordlist, real Bitcoin block headers
js/i18n/          one translation catalog per language (en.js = demo strings)
tools/i18n.mjs    translation workflow: keys, check, export, import
tests/            bun test suites for js/lib and the translations
```

The cryptography in `js/lib` is written to be read. It is checked against
published test vectors and reference implementations, but it is **not
constant-time** — never use it to protect real funds.

## Tests

`bun test` runs the suites in `tests/`:

- hashes (SHA-256, HMAC, Keccak/SHA3, RIPEMD-160) against `node:crypto` on random inputs
- secp256k1 points and RFC 6979 signatures (cross-checked against libsecp256k1)
- addresses for private key 1, Base58Check, Bech32 (BIP-173), EIP-55 and IPFS CID vectors
- BIP-39 and BIP-32 test vectors, plus the accounts Hardhat/Foundry derive from
  their test phrase and the BIP-84 vector
- the real block headers used in Module 3 (each must hash below its own target)
- the attack-probability table from the Bitcoin whitepaper, Monte Carlo checks,
  retargeting, EIP-1559 and AMM/impermanent-loss maths
- the Bitcoin Script interpreter and the rollup, fraud-proof, sampling, routing,
  oracle, custody and finality maths
- taint rules, address clustering and the traced theft (its amounts must add up)
- practice problems (300 draws each), the exam draw, and quiz data — including that
  the longest option isn’t usually the right one
- every translation: complete, no stale keys, placeholders and inline tags intact,
  plural forms present, links limited to in-page and https, every `t()` key defined

## Tech

Plain HTML/CSS/JS — no framework. [Bun](https://bun.sh) provides the dev server,
bundler and test runner (it natively treats `index.html` as the entrypoint, so
there's no config). Charts are hand-rolled SVG with hover and keyboard read-outs
and data-table alternatives. The app also uses `<dialog>`, exclusive `<details>`
accordions, hash-based routing with View Transitions, pointer-event
drag-and-drop, the Clipboard API, and CSS scroll-driven progress/reveal
animations (progressively enhanced, so they're skipped where unsupported or when
the user prefers reduced motion).
