import { readdir, readFile } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

import { prettifyId } from './classifyComps.js';

const DDRAGON = 'https://ddragon.leagueoflegends.com';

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

// Champions: `image.full` here points to splash art, not an icon. The real
// per-champion icon only exists as a crop within a shared sprite sheet
// (image.sprite + x/y/w/h), so sheets are downloaded once and reused across
// every champion that shares one.
async function fetchChampionIcons(ids, byId, version, size) {
  const out = {};
  const sheetCache = new Map(); // sprite filename -> Buffer

  for (const id of ids) {
    const entry = byId.get(id);
    if (!entry) continue; // e.g. neutral/jungle-monster units aren't in Data Dragon
    const { sprite, x, y, w, h } = entry.image;
    try {
      let sheet = sheetCache.get(sprite);
      if (!sheet) {
        // Sprite sheets live under a shared img/sprite/ directory, not
        // nested under their group's own folder (unlike individual icons).
        sheet = await fetchBuffer(`${DDRAGON}/cdn/${version}/img/sprite/${sprite}`);
        sheetCache.set(sprite, sheet);
      }
      const crop = await sharp(sheet).extract({ left: x, top: y, width: w, height: h }).toBuffer();
      out[prettifyId(id)] = await toDataUri(crop, size);
    } catch (err) {
      console.warn(`  skipping icon for ${id}: ${err.message}`);
    }
  }
  return out;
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

  console.log('Fetching champion icons (cropped from sprite sheets)...');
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

  return { ddragonVersion: version, units: unitIcons, items: itemIcons, traits: traitIcons };
}
