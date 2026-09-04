import { readdir, readFile } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

import { prettifyId } from './classifyComps.js';

const DDRAGON = 'https://ddragon.leagueoflegends.com';
const COMMUNITY_DRAGON = 'https://raw.communitydragon.org';

// Icons are resized down to roughly the size they're actually displayed at
// in the dashboard, to keep the embedded payload small.
const CHAMPION_ICON_SIZE = 48;
const ITEM_ICON_SIZE = 48;
const TRAIT_ICON_SIZE = 32;

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  return res.json();
}

async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function toDataUri(buffer, size) {
  const png = await sharp(buffer).resize(size, size).png().toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

// Every unit/item/trait ID this environment's cached match data has ever
// seen -- the universe of icons worth fetching. Reads straight from the
// match cache rather than comps.json, since comps.json only stores already
// -prettified, noise-filtered names.
async function collectRawIds(cacheDir) {
  const units = new Set();
  const items = new Set();
  const traits = new Set();

  let files;
  try {
    files = await readdir(cacheDir);
  } catch {
    return { units, items, traits };
  }

  for (const file of files) {
    let data;
    try {
      data = JSON.parse(await readFile(path.join(cacheDir, file), 'utf8'));
    } catch {
      continue; // not a match file (e.g. a cached summoner lookup), or unreadable
    }
    const info = data.info;
    if (!info?.participants) continue;

    for (const p of info.participants) {
      for (const u of p.units || []) {
        units.add(u.character_id);
        for (const item of u.itemNames || u.items || []) items.add(item);
      }
      for (const t of p.traits || []) traits.add(t.name);
    }
  }

  return { units, items, traits };
}

// Items and traits: Data Dragon's `image.full` for these is already a clean
// individual icon, so fetch it directly.
async function fetchDirectIcons(ids, byId, imgGroup, version, size) {
  const out = {};
  for (const id of ids) {
    const entry = byId.get(id);
    if (!entry) continue; // no Data Dragon match -- caller falls back to a generic badge
    try {
      const buffer = await fetchBuffer(`${DDRAGON}/cdn/${version}/img/${imgGroup}/${entry.image.full}`);
      out[prettifyId(id)] = await toDataUri(buffer, size);
    } catch (err) {
      console.warn(`  skipping icon for ${id}: ${err.message}`);
    }
  }
  return out;
}

// Champions: `image.full` here points to splash art (a wide, per-champion
// file under img/tft-champion/), not a square icon. We used to crop the
// icon out of the shared sprite sheet instead (image.sprite + x/y/w/h), but
// for recently-added champions that sheet's recorded coordinates can be
// stale/misaligned -- Data Dragon ends up handing back a *different*
// champion's cell (e.g. Zyra's entry pointing at Soraka's crop). The full
// splash file is unique per champion and never shared, so center-cropping
// it to a square sidesteps that entirely.
async function fetchChampionIcons(ids, byId, version, size) {
  const out = {};

  for (const id of ids) {
    const entry = byId.get(id);
    if (!entry) continue; // e.g. neutral/jungle-monster units aren't in Data Dragon
    try {
      const buffer = await fetchBuffer(`${DDRAGON}/cdn/${version}/img/tft-champion/${entry.image.full}`);
      const img = sharp(buffer);
      const { width, height } = await img.metadata();
      // Splash art is typically a wide 2:1 crop of a portrait; take the
      // centered square out of it before resizing down to the icon size.
      const squareSize = Math.min(width, height);
      const crop = await img
        .extract({
          left: Math.round((width - squareSize) / 2),
          top: Math.round((height - squareSize) / 2),
          width: squareSize,
          height: squareSize,
        })
        .toBuffer();
      out[prettifyId(id)] = await toDataUri(crop, size);
    } catch (err) {
      console.warn(`  skipping icon for ${id}: ${err.message}`);
    }
  }
  return out;
}

// TFT's in-client Team Planner accepts a pasted "team code" that pre-loads
// champions onto your planning board. The wire format isn't published by
// Riot -- this reconstructs the community-reverse-engineered scheme (see
// README's "Team Planner codes" section): sort every champion in the
// currently-live set alphabetically by character_id, and each champion's
// code is its 1-based rank as 2-digit hex. A full code is then
// `01` + each unit's rank (padded to 10 slots with `00`) + the set id, e.g.
// `01011229...00TFTSet18`. Unverified against the live client -- flagged as
// beta in the dashboard.
async function fetchTeamPlannerCodes(observedUnitIds) {
  const data = await fetchJson(
    `${COMMUNITY_DRAGON}/latest/plugins/rcp-be-lol-game-data/global/default/v1/tftchampions-teamplanner.json`
  );

  // The file carries a bucket per TFT set (old sets linger for historical
  // match compatibility). Pick whichever bucket's champion list overlaps
  // best with what's actually in the match cache, rather than hardcoding a
  // set name that'll go stale next rotation.
  let bestSetId = null;
  let bestIds = null;
  let bestOverlap = 0;
  for (const [setId, champs] of Object.entries(data)) {
    const ids = champs.map((c) => c.character_id);
    const overlap = ids.filter((id) => observedUnitIds.has(id)).length;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestSetId = setId;
      bestIds = ids;
    }
  }
  if (!bestSetId) return null; // nothing in the match cache matched any known set

  const sortedIds = [...bestIds].sort();
  const codes = {};
  sortedIds.forEach((id, i) => {
    if (!observedUnitIds.has(id)) return; // keep the payload to what's actually used, like the icon maps above
    codes[prettifyId(id)] = (i + 1).toString(16).padStart(2, '0').toUpperCase();
  });
  return { setId: bestSetId, codes };
}

// Fetches a small icon set (base64 data URIs, keyed by the same prettified
// names the dashboard already renders) for every unit/item/trait seen in
// the match cache. Not part of the rate-limited Riot pipeline -- Data
// Dragon has no comparable limits -- so this runs as its own step.
export async function fetchIcons({ cacheDir }) {
  console.log('Resolving latest Data Dragon version...');
  const versions = await fetchJson(`${DDRAGON}/api/versions.json`);
  const version = versions[0];
  console.log(`Using Data Dragon ${version}.`);

  const [champData, itemData, traitData] = await Promise.all([
    fetchJson(`${DDRAGON}/cdn/${version}/data/en_US/tft-champion.json`),
    fetchJson(`${DDRAGON}/cdn/${version}/data/en_US/tft-item.json`),
    fetchJson(`${DDRAGON}/cdn/${version}/data/en_US/tft-trait.json`),
  ]);
  const champById = new Map(Object.values(champData.data).map((v) => [v.id, v]));
  const itemById = new Map(Object.values(itemData.data).map((v) => [v.id, v]));
  const traitById = new Map(Object.values(traitData.data).map((v) => [v.id, v]));

  const { units, items, traits } = await collectRawIds(cacheDir);
  console.log(`Found ${units.size} units, ${items.size} items, ${traits.size} traits in the match cache.`);

  console.log('Fetching champion icons (center-cropped from splash art)...');
  const unitIcons = await fetchChampionIcons(units, champById, version, CHAMPION_ICON_SIZE);
  console.log('Fetching item icons...');
  const itemIcons = await fetchDirectIcons(items, itemById, 'tft-item', version, ITEM_ICON_SIZE);
  console.log('Fetching trait icons...');
  const traitIcons = await fetchDirectIcons(traits, traitById, 'tft-trait', version, TRAIT_ICON_SIZE);

  console.log(
    `Resolved icons: ${Object.keys(unitIcons).length}/${units.size} units, ` +
      `${Object.keys(itemIcons).length}/${items.size} items, ` +
      `${Object.keys(traitIcons).length}/${traits.size} traits ` +
      '(unmatched IDs -- e.g. neutral/jungle-monster units -- keep the dashboard\'s generic badge).'
  );

  console.log('Fetching Team Planner codes (beta, unofficial format)...');
  let teamPlanner = null;
  try {
    teamPlanner = await fetchTeamPlannerCodes(units);
    console.log(
      teamPlanner
        ? `Resolved Team Planner codes: ${Object.keys(teamPlanner.codes).length}/${units.size} units (set ${teamPlanner.setId}).`
        : 'No Team Planner set matched the match cache -- skipping.'
    );
  } catch (err) {
    console.warn(`  skipping Team Planner codes: ${err.message}`);
  }

  return { ddragonVersion: version, units: unitIcons, items: itemIcons, traits: traitIcons, teamPlanner };
}
