[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/somanybaby/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/somanybaby/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# token-radar-01 entry

A radar for token launches that have not happened yet. It reads one sealed
snapshot of every protocol DefiLlama tracks (758 protocols, fetched 14
November 2026), finds the ones that record no token, and ranks them by an
implied value — what a launch would be worth, estimated from the snapshot
alone. The board holds **178 rows**: all 40 protocols on the snapshot's
watchlist (TVL at or above the $50M floor) plus 138 pre-token protocols
below the floor, strongest first. A second view lists the 24 largest
protocols that already trade, by market cap, so the board's implied values
can be read against real ones.

Top of the board: **Steakhouse Financial, implied $652.4M** (TVL $2.75B),
followed by Gauntlet ($388.5M) and Veda ($373.5M).

## How the model works (radar-2)

Same formula for every row, no protocol special-cased:

```
implied = max(1, round(
  tvl × 0.25
  × (1 + clamp(change_7d, -60, 120) / 100 × 0.5)
  × (0.6 + min(age_days, 1095) / 1095 × 0.4)
  × (1 + 0.02 × min(chains, 10))
))
```

TVL is the size of the business a token would price; 7-day growth is the
only momentum the snapshot carries; age is survival; chain count is reach.
Unknown listing age counts as 365 days. No category prior: the snapshot
gives no launch multiple per category, so inventing one would be guessing.

A protocol is not ranked when it is a wrapped, staked or bridged product
of something that already trades: category Bridge, Canonical Bridge,
Liquid Staking, Liquid Restaking, Restaked BTC or CEX; a name ending in a
version marker (V2, 2.0 and the like); a name carrying a whole word
wrapped, staked or staking; or a name beginning with an exchange's name.
That is the watchlist's own definition, applied to the early rows below
the floor as well.

Each row carries a six-step farm plan, generated from its own record
(category, chains, TVL, age): a fresh wallet, the category's action with
a capital sized to the protocol's TVL, one qualifying action a week, a
hold of 30–60 days, a check of the protocol's own points page, and a farm
log. No step claims a points program or an airdrop exists.

## The dashboard

`dashboard/` is a static page with no network: open `dashboard/index.html`
next to `data.js` and it renders. It has the ranked board (search, filter
by category and chain, watchlist-only, sort), a detail view for every
protocol (stats, how the implied value is built factor by factor, the six
farm steps), the already-trading list, and a page that states the model,
its constants and its limits.

## Run it

```sh
node main.ts --input <snapshot.json|directory>   # writes /output
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

Node 22 or later, standard library only, nothing to install. The program
writes `board.json`, `data.js`, copies `dashboard/` and `screenshots/`,
and writes `dossier.json` last with the vendored make.fun library
(`vendor/makefun-board.ts`). The run is fully deterministic: repeated runs
on the same snapshot produce byte-for-byte identical files.

## Output

- Board: 178 rows, 40/40 watchlist covered, farm steps 123–183 characters each
- `board.json`: 251,702 bytes
- `data.js`: 235,605 bytes
- Screenshots: 3 JPEGs, 1280×800 — the board, a protocol detail view, a filtered view

An implied value is the model's estimate from one snapshot. It is not a
prediction that a token will launch, what it will list at, or that any
airdrop will happen. Nothing here is investment advice.
