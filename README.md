# TFT Comp Stats

Pulls Challenger-tier TFT match data from the Riot Games API and aggregates it
into per-comp stats (average placement, top-4 rate, play count), filtered to
the current patch.

## Pipeline

1. **tft-league-v1** — fetch the Challenger ladder for a platform (e.g. `NA1`).
2. **PUUIDs** — Challenger entries usually already carry `puuid`; falls back
   to a `tft-summoner-v1` lookup by `summonerId` when they don't.
3. **tft-match-v1** — fetch each sampled player's recent ranked match IDs
   (deduped across players, since Challenger players share lobbies), then
   full match details for each unique match.
4. **Extraction** — pull each participant's units, traits, augments, and
   placement out of the match details. By default this keeps all 8
   participants per match (not just the sampled players), since match
   details already include everyone and they're overwhelmingly other
   high-elo players too — this meaningfully grows the sample size.
5. **Patch filter** — determines the current patch as the modal
   `game_version` across everything pulled, and drops anything else (guards
   against a run spanning a patch boundary).
6. **Comp classification + aggregation** — classifies each participant into
   a named comp archetype (see below) and computes `avgPlacement`,
   `top4Rate`, and `playCount` per comp, writing the result to `comps.json`.

## Setup

```bash
npm install   # no dependencies today, but keeps this future-proof
cp .env.example .env
# edit .env: set RIOT_API_KEY, and any other overrides
```

Node 18.17+ works via native `fetch`; Node 20+ can load `.env` natively:

```bash
node --env-file=.env index.js
```

On Node 18, either export the vars in your shell or use a loader like
`node -r dotenv/config index.js` (add `dotenv` as a dependency if you go
that route).

### Sanity-check your config cheaply

```bash
DRY_RUN=true node --env-file=.env index.js
```

This runs steps 1-2 only (Challenger ladder + PUUID resolution) and stops
before any match calls, so you can confirm your API key/platform/queue are
right without burning your match-detail rate limit budget.

## Defining comps (`comps-config.json`)

There's no Riot API for "named comps" — sites like tactics.tools maintain
these by hand each patch. `comps-config.json` ships with the schema and one
placeholder entry; replace it with real archetypes for the current
set/patch:

```json
{
  "archetypes": [
    {
      "name": "Example Comp Name",
      "coreTraits": ["TFT_TRAIT_ExampleTraitA", "TFT_TRAIT_ExampleTraitB"],
      "coreUnits": ["TFT_ExampleCarryUnit"]
    }
  ]
}
```

- `coreTraits` / `coreUnits` must use Riot's internal IDs exactly as they
  appear in match data (check a cached match under `.cache/*.json`, or
  Data Dragon's `tft-trait.json` / `tft-champion.json`), not display names.
- A participant is classified into whichever archetype's core traits+units
  it matches the highest fraction of, as long as that fraction is at least
  `MIN_COMP_SCORE` (default `0.5`). Below that, it's bucketed as `"Other"`.
- Until you fill this in with real comps, nearly everything will land in
  `"Other"` — that's expected, not a bug.

## Configuration

All via environment variables — see `.env.example` for the full list and
defaults, including:

- `TFT_PLATFORM`, `TFT_QUEUE` — which ladder/queue to sample.
- `MAX_PLAYERS`, `MATCHES_PER_PLAYER` — sample size caps, since pulling the
  entire Challenger ladder's full match history is thousands of API calls.
- `RATE_LIMIT_PER_SECOND`, `RATE_LIMIT_PER_2MIN` — tuned just under a
  development key's limits (20/1s, 100/2min) by default; raise if you have a
  production/personal key with higher limits.
- `USE_CACHE`, `CACHE_DIR` — match details and summoner lookups are cached
  to disk (immutable data) so reruns don't re-spend rate limit budget.
- `INCLUDE_ALL_PARTICIPANTS` — set `false` to only analyze the sampled
  Challenger players themselves rather than all 8 per match.

## Output (`comps.json`)

```json
{
  "generatedAt": "...",
  "platform": "NA1",
  "queue": "RANKED_TFT",
  "currentPatch": "14.18.xxx",
  "playersSampled": 50,
  "matchesFetched": 340,
  "participantsAnalyzed": 2513,
  "comps": {
    "Example Comp Name": { "playCount": 214, "avgPlacement": 4.12, "top4Rate": 0.57 },
    "Other": { "playCount": 1980, "avgPlacement": 4.51, "top4Rate": 0.49 }
  }
}
```

## Notes / caveats

- **Rate limits**: a development key (100 req/2min) means a run of 50
  players × 10 matches can realistically take several minutes — this is
  expected, not a hang. Watch the console progress logs.
- **Region routing**: `src/regions.js` maps platform → regional routing
  (`americas` / `europe` / `asia` / `sea`) for match-v1 calls. Riot has
  reshuffled this mapping before (e.g. OCE); update it there if you see
  404/400s pulling matches for your platform.
- **Queue filtering**: match extraction only keeps games on Ranked TFT
  (`queue_id === 1100`) even if a player's recent match history includes
  Hyper Roll, Double Up, or normals.
