# Rolldown

A static site showing the best TFT comps and emblem/artifact lines on the
current patch, built from Riot API ranked match data. Two pages:

- **Best Comps** (`index.html`): the 10 comps with the best adjusted average
  placement. Each card has tier, average placement, top-4/win rate, play
  rate, a board preview, and per-carry item builds: best build, most common
  build, and each item's build rate and placement impact.
- **Conditional Lines** (`lines.html`): which comp to play when you get a
  specific emblem or artifact. Each line compares the comp's placement with
  vs. without the item, shows which unit usually holds it, and which units
  the line adds or cuts. Filter by type or pick the item you were handed.

## Quick start

```bash
npm install
cp .env.example .env      # set RIOT_API_KEY
npm run refresh           # fetch matches -> build stats -> fetch icons
npm run serve             # http://localhost:8080
```

`site/` is plain HTML/CSS/JS with no build step, so it can be hosted anywhere
static (GitHub Pages, Netlify, S3). It reads `site/data/stats.json` and
`site/data/assets.json`.

## Pipeline

| Script | What it does | API calls |
| --- | --- | --- |
| `npm run fetch-matches` | Walks the ladder from Challenger down to `MIN_TIER` for the top `MAX_PLAYERS` active players, then caches their recent ranked matches in `.cache/`. | Riot API (rate-limited) |
| `npm run build-stats` | Reads every cached match, keeps the current set and patch, groups boards into comps, computes item and conditional-line stats, writes `site/data/stats.json`. | none |
| `npm run fetch-assets` | Fetches official names and icons from Data Dragon for everything in `stats.json`, writes `site/data/assets.json`. | Data Dragon (no key) |

Match details are cached forever, so each refresh only fetches new games and
the sample grows across refreshes; `build-stats` drops anything not on the
current patch. With a development key, a 100 × 15 pull takes about 20 minutes.

Early in a set the apex tiers can be nearly empty, which is why sampling walks
down the ladder instead of only taking Challenger/Grandmaster.

## How the numbers work

- **Comps** are found by clustering boards on their units (cosine similarity,
  k-means-style with trait-signature seeds), so variants of one comp count
  together rather than splitting by whichever unit held the most items.
  Clusters smaller than ~0.35% of boards are dropped as noise. A comp's name
  is its top trait plus its main item holder.
- **Adjusted placement** pulls small samples toward 4.5 (20 games of weight),
  so a comp with a few lucky games can't top the "best performing" list.
  Tiers: S ≤ 4.00, A ≤ 4.25, B ≤ 4.50, C ≤ 4.75, else D.
- **Item builds** are computed per unit within a comp, ignoring leftover
  components. *Best build* is the full 3-item set with the best adjusted
  placement among sets seen in ≥ 5% of the unit's games. Δ is the average
  placement when an item is built minus when it isn't (negative is better).
- **Conditional lines** compare a comp's boards holding an emblem or artifact
  against its boards without it, counting only boards that reached the
  comp's usual top-4 level (capped at 8). Without that, early busts, which
  never finish a board, make every item look strong. A line needs ≥ 6 games,
  must not be on > 85% of the comp's boards (otherwise it's just the
  default), must improve adjusted placement by ≥ 0.3, and must land at ≤ 4.3.

Rolldown isn't endorsed by Riot Games and doesn't reflect the views or
opinions of Riot Games or anyone officially involved in producing or
managing Riot Games properties.
