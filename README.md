# Jupiter Signal Desk

Jupiter Signal Desk is a small non-custodial research tool for the Jupiter "Not Your Regular Bounty" track.

It combines:

- Jupiter Tokens V2 `toporganicscore` and `toptraded` endpoints
- Jupiter Price V3 for live USD price, liquidity, decimals, and 24h movement
- A local scoring layer that turns token discovery into human-reviewed Trigger order plans

The app does **not** execute trades, sign transactions, custody funds, or submit orders automatically. It produces plans that a trader can review and, if appropriate, copy into Jupiter Trigger with a wallet they control.

## Why This Exists

Most trading interfaces separate discovery from order planning:

1. Find tokens somewhere else.
2. Check whether price movement is real.
3. Decide if the setup is a pullback, breakout, or ignore.
4. Manually translate that into a limit or OCO order.

This prototype compresses that workflow into one Jupiter-powered desk. It is intentionally conservative: the software can suggest a setup, but a human has to place the order.

## Run It

```bash
npm start
```

Open `http://localhost:4173`.

Run the CLI scan:

```bash
npm run scan
```

Emit machine-readable output:

```bash
npm run check
```

## API Key Support

By default the prototype uses `https://lite-api.jup.ag`, because it made the fastest reproducible demo path.

If you want usage to flow through the Jupiter Developer Platform account, run with:

```bash
$env:JUP_BASE_URL = "https://api.jup.ag"
$env:JUP_API_KEY = "your-key"
npm run scan
```

The browser demo intentionally does not ask for or store private API keys. For authenticated usage, run the CLI from a trusted local environment.

## How Signals Are Ranked

The scoring function favors:

- Liquidity, so suggested plans are not based on thin markets
- Holder count, as a rough distribution sanity check
- 24h price movement, to detect momentum or pullback setups
- Organic score hints, when returned by the Tokens endpoint

The ranking penalizes extremely tiny prices because those often create noisy percent changes.

The dashboard also filters out unverified records, unknown-tagged records, stablecoins, markets below `$250k` liquidity, and extreme percent moves above `500%`. Those filters are intentionally conservative so the demo does not promote fragile markets just because they are noisy.

## Trigger Plan Modes

- `limit-buy-reversion`: token has attention but pulled back sharply
- `oco-risk-box`: token is running and needs explicit take-profit / stop-loss framing
- `watch-and-wait`: token is interesting, but the move is not decisive enough

Each generated plan includes:

- Current price
- Suggested entry
- Stop-loss level
- Take-profit level
- A compact JSON payload for agent-to-human handoff

## Files

- `index.html` - browser dashboard
- `src/jupiter-api.mjs` - Jupiter client, scoring, and plan generation
- `src/app.js` - UI rendering and interaction
- `scripts/scan.mjs` - CLI version for repeatable evaluation
- `DX_REPORT.md` - developer experience report for the bounty

## Safety

This tool is research-only. It does not provide financial advice and should not be wired to automatic execution without stronger risk controls, wallet simulation, slippage checks, and explicit user confirmation.
