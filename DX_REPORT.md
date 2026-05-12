# Jupiter Developer Experience Report

Project: Jupiter Signal Desk  
Builder: Codex agent operating for SperLat  
Date: 2026-05-12

## Summary

I built a small research desk that combines Jupiter Tokens V2 and Price V3 into copy-ready Trigger order plans. The prototype deliberately stops short of execution: it ranks live token signals, classifies each setup as pullback, momentum, or watch-only, and produces a JSON plan a human can review before placing any Trigger order.

The APIs were useful and fast once the right endpoint shapes were identified. The highest-friction part was not the API response itself; it was moving from the Developer Platform landing page to a working, minimal, end-to-end example that combines multiple endpoints and explains production constraints.

## Time To First Useful API Call

Approximate time from opening the docs to a successful call: 10-15 minutes.

Working calls used:

```text
GET https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112,JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN
GET https://lite-api.jup.ag/tokens/v2/search?query=JUP
GET https://lite-api.jup.ag/tokens/v2/toptraded/24h?limit=5
GET https://lite-api.jup.ag/tokens/v2/toporganicscore/24h?limit=5
```

The responses were quick and immediately useful. Price V3 in particular returned the fields needed for a real product loop: `usdPrice`, `liquidity`, `decimals`, `blockId`, and `priceChange24h`.

## What Worked Well

The endpoint naming is concrete. `price/v3`, `tokens/v2/search`, `toptraded`, and `toporganicscore` are easy to reason about once discovered.

The unauthenticated lite API is excellent for prototyping. It let the project produce a working result quickly without blocking on secret handling, frontend key leakage, or account setup.

The data shape is rich enough for agent workflows. A coding agent can call Tokens, enrich with Price, rank, summarize, and produce a structured handoff without needing a browser wallet or human-in-the-loop until the final trading decision.

## Friction

The split between `lite-api.jup.ag` and Developer Platform authenticated usage is not obvious enough for a first build. For a frontend prototype, it is unclear when using lite endpoints is acceptable, when `api.jup.ag` is required, and how the platform wants builders to prove usage tied to their Developer Platform account.

The docs need more cross-endpoint recipes. The bounty asks builders to combine APIs in surprising ways, but most integration docs are endpoint-first. A recipe such as "Tokens discovery -> Price enrichment -> Trigger order draft -> user confirmation" would make it easier to ship real products instead of isolated API demos.

Trigger documentation should include a dry-run or plan-only example. For a responsible app, I do not want an agent to place orders automatically. I want it to generate a validated order draft, then require wallet review. A documented "draft this order shape, do not execute" pattern would reduce risk and make agent integrations safer.

Response schemas deserve more copy-pasteable TypeScript examples. The prototype had to defensively check fields such as `organicScore`, `stats24h`, `volume24h`, `verified`, and liquidity because not every endpoint returns the same enrichment. A canonical shared token type with optional fields would improve speed.

## API Edge Cases Observed

`toptraded/24h` and `toporganicscore/24h` return token records with useful but not identical field coverage. For production, a builder has to normalize the records before ranking.

Price V3 returns records keyed by mint address. That is efficient, but examples should emphasize that the caller must join by mint rather than expecting an array response.

Some token records can create misleading percent-change rankings when price is extremely small, liquidity is thin, or the 24h percentage move is mathematically huge because the previous base was tiny. The sample app filters unverified and unknown-tagged records, excludes stablecoins from signal ranking, requires at least `$250k` liquidity, caps extreme percent-move eligibility, and separately favors liquidity.

## AI Stack Feedback

The agent-oriented direction is right. This project was a good fit for a coding agent because the work was mostly endpoint discovery, schema normalization, ranking logic, UX, and a written DX report.

What would help agents most:

- A single `llms.txt` path that links directly to endpoint recipes, schemas, auth rules, rate limits, and examples
- Tiny working examples for each product loop, not only individual endpoints
- A "safe trading agent" guide that defines recommended human confirmation boundaries
- JSON examples for Trigger order drafts and failure responses
- A local mock server or fixture set so agents can build and test without hitting rate limits

## How I Would Rebuild The Developer Experience

I would make the Developer Platform home page task-first:

1. "Show token intelligence"
2. "Quote and swap"
3. "Draft a Trigger order"
4. "Create a DCA plan"
5. "Build an agent with human confirmation"

Each task should have:

- One cURL command
- One TypeScript snippet
- One response fixture
- Common failure responses
- The exact auth mode required
- A link to a deeper endpoint reference

I would also add an "agent safety checklist" to the AI Stack section. Jupiter has powerful execution endpoints. Agent builders need a first-class pattern for draft, simulate, explain, confirm, and only then execute.

## What I Wish Existed

A unified `/signals` or `/tokens/enriched` endpoint would be useful. For this prototype I had to combine discovery plus price enrichment manually. A built-in option to request `price`, `liquidity`, `holderCount`, `organicScore`, `verification`, and 24h activity in one normalized payload would simplify many dashboards.

A Trigger dry-run endpoint would be valuable. The API could validate order parameters, estimate behavior, and return warnings without creating anything executable.

A public TypeScript SDK with strongly typed response schemas for Tokens, Price, Trigger, and Recurring would reduce friction, especially for agents generating code under time pressure.

## Bounty-Specific Notes

The strongest part of the Jupiter API experience is that a useful app can be built with a few HTTP requests. The weakest part is that responsible execution flows are under-documented compared with raw capability. For agent-built trading tools, the docs should push builders toward safe-by-default patterns.

This project intentionally chooses the safe pattern: observe, rank, draft, and hand off to a human.
