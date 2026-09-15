# TFT Comp Stats

Pulls apex-tier (Challenger + Grandmaster by default) TFT match data from the
Riot Games API and aggregates it into per-comp stats (average placement,
top-4 rate, play count, a typical board of units/items, and a leveling
pattern classification), filtered to the current patch. A separate output
also surfaces which Emblem/Artifact pairings meaningfully outperform a
unit's own baseline placement — see "Conditional item synergies" below.

## Pipeline

1. **tft-league-v1** — fetch the apex ladder(s) for a platform (e.g. `NA1`).
   Challenger alone can be a thin sample on some platforms/queues, so this
   pools it with Grandmaster (configurable via `LEAGUE_TIERS`) for a larger,
   still high-elo pool.
2. **PUUIDs** — ladder entries usually already carry `puuid`; falls back to a
   `tft-summoner-v1` lookup by `summonerId` when they don't.
3. **tft-match-v1** — fetch each sampled player's recent ranked match IDs
   (deduped across players, since apex-tier players share lobbies), then full
   match details for each unique match.
4. **Extraction** — pull each participant's units, traits, augments, final
   level, and placement out of the match details. By default this keeps all
   8 participants per match (not just the sampled players), since match
   details already include everyone and they're overwhelmingly other
   high-elo players too — this meaningfully grows the sample size.
5. **Patch filter** — determines the current patch as the modal
   `game_version` across everything pulled, and drops anything else (guards
   against a run spanning a patch boundary).
6. **Comp classification + aggregation** — classifies each participant into
   a comp name derived from their own board (see below), computes
   `avgPlacement`, `top4Rate`, and `playCount` per comp, and summarizes each
   comp's typical board (most-played units and, per unit, most-played items;
   each trait's typical active unit count; and the comp's typical leveling
   pattern — see "Leveling pattern classification" below), writing the
   result to `comps.json`.

## Leveling pattern classification

Each comp is tagged with the standard TFT vocabulary for its economy plan —
`reroll1` (1-Cost Reroll), `reroll2` (2-Cost Reroll), `reroll3` (3-Cost
Reroll), `fast8`, or `fast9` — computed per participant in
`classifyLevelingPattern` (`src/steps/classifyComps.js`) and rolled up to a
comp's most common tag in `summarizeLevelingPattern`
(`src/steps/aggregate.js`).

This reads entirely off the participant's final board (star levels, unit
cost) rather than needing turn-by-turn history, which match-v1 doesn't
expose. It counts *carries* (units at 2+ stars, standing in for "itemized
and built around" since match-v1 has no damage data to identify a carry
outright) at each cost tier directly, rather than picking one single "the"
carry for the whole board first — a board can have several real carries
(a Fast 8 board commonly 2-stars more than one 4-cost; a 1-Cost Reroll
board's whole point is multiple 3-starred 1-costs), and gating on just one
misreads those: a board with several invested 1-cost carries alongside a
single 2-cost pickup is a 1-Cost Reroll, not a Fast 8, even though the
2-cost individually out-items each 1-cost:

- **Reroll tiers**: 3-starring *multiple* 1-cost or 2-cost units is a
  deliberate, costly investment that doesn't happen by accident, so 2+ at
  a cost tags `reroll1`/`reroll2`. A single 3-starred 3-cost carry already
  implies a dedicated rolldown on its own, so one is enough to tag
  `reroll3`.
- **Fast 8 vs. Fast 9** is gated on 5-cost carries specifically, and
  requires *multiple* — a single 5-cost splash pick (e.g. a 1-off 3-item
  scam) alongside an otherwise 4-cost-carry board doesn't make it a Fast 9.
  Only when the board actually carries more than one 5-cost does it read
  as one; everything else (including an all-4-cost board, or one with no
  4-5 cost carry at all) defaults to `fast8`.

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

This runs steps 1-2 only (apex ladder(s) + PUUID resolution) and stops
before any match calls, so you can confirm your API key/platform/queue are
right without burning your match-detail rate limit budget.

## Defining comps

There's no Riot API for "named comps" — sites like tactics.tools maintain
these by hand each patch, and hand-maintaining a list here would mean
updating it every set/patch too. Instead, each participant's comp name is
derived automatically from their own board, with no config file to
maintain:

- Their top `TOP_TRAIT_COUNT` (default `2`) active traits, highest tier
  first (tiebroken by unit count) — traits that only ever apply to one
  specific champion (Riot's `...UniqueTrait` convention) are excluded since
  they don't represent a shared synergy.
- Their "carry" unit — highest star level, tiebroken by item count then
  cost. There's no damage data in this API to identify the true carry, so
  this is a proxy.

These combine into a name like `"Sniper + Edgelord (Jinx)"`. Internal IDs
(e.g. `DA_18_Riftbeast`) are cleaned up into readable words on a
best-effort basis (see `prettifyId` in `src/steps/classifyComps.js`) — it's
a heuristic, not exhaustive, so tweak it if a new set's IDs don't clean up
well.

This trades curated names for zero maintenance: it produces more
finer-grained buckets than a hand-picked archetype list would (two boards
with the same traits but a different carry stay separate), but adapts
automatically to every patch and set with no manual updates.

## Configuration

All via environment variables — see `.env.example` for the full list and
defaults, including:

- `TFT_PLATFORM`, `TFT_QUEUE` — which ladder/queue to sample.
- `LEAGUE_TIERS` — which apex tiers to pool players from (`CHALLENGER`,
  `GRANDMASTER`, `MASTER`), comma-separated. Defaults to Challenger +
  Grandmaster; add Master too if you need an even larger sample.
- `MAX_PLAYERS`, `MATCHES_PER_PLAYER` — sample size caps, since pulling every
  apex-tier player's full match history is thousands of API calls.
- `RATE_LIMIT_PER_SECOND`, `RATE_LIMIT_PER_2MIN` — tuned just under a
  development key's limits (20/1s, 100/2min) by default; raise if you have a
  production/personal key with higher limits.
- `USE_CACHE`, `CACHE_DIR` — match details and summoner lookups are cached
  to disk (immutable data) so reruns don't re-spend rate limit budget.
- `INCLUDE_ALL_PARTICIPANTS` — set `false` to only analyze the sampled
  apex-tier players themselves rather than all 8 per match.
- `TOP_TRAIT_COUNT` — how many top active traits to fold into each
  auto-generated comp name (see "Defining comps" above).
- `TOP_UNITS_PER_COMP`, `TOP_ITEMS_PER_UNIT` — how many units (and items per
  unit) to keep in each comp's board summary (see "Output" below).

## Output (`comps.json`)

```json
{
  "generatedAt": "...",
  "platform": "NA1",
  "queue": "RANKED_TFT",
  "currentPatch": "14.18.xxx",
  "currentSet": 18,
  "playersSampled": 50,
  "matchesFetched": 340,
  "participantsAnalyzed": 2513,
  "comps": {
    "Sniper + Edgelord (Jinx)": {
      "playCount": 214,
      "avgPlacement": 4.12,
      "top4Rate": 0.57,
      "traits": [
        { "id": "Sniper", "playRate": 1.0, "style": 3, "numUnits": 3 },
        { "id": "Edgelord", "playRate": 0.94, "style": 3, "numUnits": 2 }
      ],
      "units": [
        {
          "id": "Jinx",
          "rarity": 3,
          "playRate": 0.98,
          "avgStar": 2.1,
          "items": [
            { "id": "Giant Slayer", "playRate": 0.71 },
            { "id": "Infinity Edge", "playRate": 0.54 }
          ]
        }
      ],
      "levelingPattern": "fast8"
    },
    "Other": { "playCount": 8, "avgPlacement": 4.51, "top4Rate": 0.49, "traits": [], "units": [], "levelingPattern": "fast8" }
  }
}
```

`traits` lists each comp's active synergy traits by how often they show up
across that comp's boards (`playRate`), with `style` being Riot's tier level
(`1`=bronze, `2`=silver, `3`=gold, `4`=prismatic) and `numUnits` the trait's
typical active unit count (e.g. `3` for a comp that usually hits a 3-unit
breakpoint). `units` lists the comp's most-played units (`rarity` is
0-indexed cost, i.e. `0` = 1-cost) with their average star level and
most-played items — both lists are capped and noise-filtered by
`TOP_UNITS_PER_COMP`/`TOP_ITEMS_PER_UNIT` and a minimum play-rate threshold,
so one-off flex picks don't clutter the board summary. `levelingPattern` is
covered in its own section above.

## Conditional item synergies (`itemSynergies.json`)

A separate, independent output (`src/steps/computeItemSynergies.js`) for
**Emblems and Artifacts** specifically — TFT's "conditional" items, where an
emblem outright grants a trait and an artifact grants a build-around effect,
either of which can make an otherwise-unplayed unit viable or unlock a comp
that wouldn't otherwise exist. Ordinary component/completed items aren't
part of this output; `comps.json`'s per-unit `items` already covers those.

For every `(unit, item)` pairing actually observed, it compares the average
placement of games where that unit held the item against games where it
didn't — i.e. does this specific pairing outperform the unit's own
baseline, not just "is it popular":

```json
{
  "generatedAt": "...",
  "platform": "NA1",
  "queue": "RANKED_TFT",
  "currentPatch": "14.18.xxx",
  "currentSet": 18,
  "participantsAnalyzed": 2513,
  "minGamesWith": 15,
  "minGamesWithout": 20,
  "synergies": [
    {
      "unit": "Master Yi",
      "rarity": 2,
      "item": "Brawler Emblem",
      "itemType": "emblem",
      "gamesWith": 61,
      "gamesWithout": 154,
      "avgPlacementWith": 3.72,
      "avgPlacementWithout": 4.14,
      "placementDelta": 0.42,
      "topComp": {
        "name": "Brawler + Adaptor (Master Yi)",
        "playCount": 31,
        "avgPlacement": 3.39,
        "top4Rate": 0.58,
        "traits": [ /* same shape as a comps.json entry's traits */ ],
        "units": [ /* same shape as a comps.json entry's units */ ],
        "levelingPattern": "reroll3"
      }
    }
  ]
}
```

`placementDelta` is `avgPlacementWithout - avgPlacementWith`, so positive
means holding the item placed better on average (placement is 1-8, lower is
better). Both `gamesWith` and `gamesWithout` are gated by
`MIN_GAMES_WITH_ITEM`/`MIN_GAMES_WITHOUT_ITEM` so a pairing only shows up
once both sides of the comparison have a real sample — a unit that's only
ever been seen holding an item has no meaningful "without" baseline to
compare against, and vice versa. Both default fairly strict (15/20): this
output is meant for a quick, confident glance while picking between offered
items, not a long tail of 8-game flukes.

Only 1-4 cost units are considered (`MAX_CONDITIONAL_RARITY` in the same
file) — a 5-cost is itemized as a build-around almost every game it's
played regardless of emblem/artifact, so the delta mostly measures "did this
player hit their 5-cost" rather than "did this item unlock something," and
the resulting signal isn't actionable the way it is for cheaper units.

`topComp` is the single most-played comp among a pairing's "with" games,
aggregated by `aggregateComps` grouped by carry unit alone (coarser than
`comps.json`'s trait+carry grouping — a single pairing is a much smaller
slice of the data, and grouping by trait signature too fragments it into
many near-duplicate one-off boards). Its display name is then rebuilt from
that group's own top traits, so it reads the same as a `comps.json` name
(e.g. `"Brawler + Adaptor (Master Yi)"`). `playCount` here is how many of
the pairing's `gamesWith` games actually matched this one comp — a low
ratio against `gamesWith` means the pairing doesn't have one dominant board,
just several. `topComp` is `null` if the pairing has no participants to
aggregate (shouldn't happen given `minGamesWith` gates on this same set).

Emblems/artifacts are identified by a substring check on Riot's raw item id
(`conditionalItemType` in the same file) rather than a hardcoded item list,
so it holds up across set rotations without maintenance.

## Icons (`icons.json`)

```bash
npm run fetch-icons
```

Fetches real champion/item/trait icons from Riot's [Data
Dragon](https://developer.riotgames.com/docs/lol#data-dragon) for every
unit/item/trait seen in the match cache (`CACHE_DIR`), and writes them to
`ICONS_OUTPUT_FILE` (default `icons.json`) as base64 data URIs keyed by the
same prettified names `comps.json` uses — a consuming front end can look up
`icons.units['Jinx']` etc. and fall back to a generic badge when a key is
missing.

This is separate from `index.js`/`comps.json`:

- It needs network access to `ddragon.leagueoflegends.com`, not just the two
  Riot API hosts, and Data Dragon has none of the Riot API's rate limits, so
  there's no need to route it through `RIOT_API_KEY` or the rate limiter.
- Icons only need re-fetching when the set/patch changes, not on every
  `comps.json` run — run it once after your first real pull, then only
  again after Riot ships new assets.
- Not every ID resolves: neutral/jungle-monster units (krugs, Scuttle Crab,
  etc.) aren't real champions and have no Data Dragon entry, so they're
  just absent from `icons.json` — expected, not a bug.
- Champion icons are built by fetching each champion's own splash art
  (`img/tft-champion/<image.full>`) and center-cropping it to a square —
  not by cropping Data Dragon's shared sprite sheets (`img/sprite/<file>.png`
  at each champion's `x/y/w/h`), which this used to do. That was dropped
  after it turned out those sprite-sheet coordinates can be stale/misaligned
  for recently-added champions, silently handing back a *different*
  champion's crop (e.g. Zyra's entry pointing at Soraka's cell). The
  per-champion splash file is never shared, so it can't have that problem.
  See `src/steps/fetchIcons.js` if a future Data Dragon version changes
  this again.

## Notes / caveats

- **`game_version` can itself be a placeholder**: observed live, Riot's
  `game_version` field returned the literal string `"TFT Unreal Version
  ?.?.?.?"` for every match in a run — not a bug in this pipeline, just
  what the API handed back for that patch. `currentPatch` faithfully
  reflects whatever `game_version` actually says, broken-looking or not;
  `currentSet` (from the separate, reliably-populated `tft_set_number`
  field) is there specifically so a display doesn't have to depend on
  `game_version` looking sane.
- **Rate limits**: a development key (100 req/2min) means a run of 50
  players × 10 matches can realistically take several minutes — this is
  expected, not a hang. Watch the console progress logs.
- **Sample size**: Challenger alone can be a very small ladder on some
  platforms (sometimes just a handful of players depending on the season),
  which is why `LEAGUE_TIERS` defaults to Challenger + Grandmaster. If a run
  still only samples a handful of players, check the ladder size for your
  platform/queue before assuming something's broken.
- **Region routing**: `src/regions.js` maps platform → regional routing
  (`americas` / `europe` / `asia` / `sea`) for match-v1 calls. Riot has
  reshuffled this mapping before (e.g. OCE); update it there if you see
  404/400s pulling matches for your platform.
- **Queue filtering**: match extraction only keeps games on Ranked TFT
  (`queue_id === 1100`) even if a player's recent match history includes
  Hyper Roll, Double Up, or normals.
- **Network access for icons**: in a sandboxed/restricted environment,
  `npm run fetch-icons` additionally needs `ddragon.leagueoflegends.com`
  allowed outbound (`index.js` only ever talks to the two Riot API hosts).
  If your environment's outbound HTTP(S) goes through a proxy that Node's
  native `fetch` doesn't pick up automatically from `HTTPS_PROXY`,
  `fetch-icons.js` already points it at `undici`'s `ProxyAgent` when that
  env var is set.
