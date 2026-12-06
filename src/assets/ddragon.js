import sharp from 'sharp';

const DDRAGON = 'https://ddragon.leagueoflegends.com';

const KINDS = {
  units: { file: 'tft-champion', size: 64 },
  items: { file: 'tft-item', size: 48 },
  traits: { file: 'tft-trait', size: 32 },
  augments: { file: 'tft-augments', size: 48 },
};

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

async function iconDataUri(version, entry, size) {
  const { group, icon, full, sprite, x, y, w, h } = entry.image;
  let img;
  if (icon || !sprite) {
    img = sharp(await fetchBuffer(`${DDRAGON}/cdn/${version}/img/${group}/${icon || full}`));
  } else {
    // Older champion data only offers a crop of a shared sprite sheet.
    const sheet = await fetchBuffer(`${DDRAGON}/cdn/${version}/img/sprite/${sprite}`);
    img = sharp(sheet).extract({ left: x, top: y, width: w, height: h });
  }
  const webp = await img.resize(size, size, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
  return `data:image/webp;base64,${webp.toString('base64')}`;
}

// Official names for every ID in `labelIds`, plus icons (as small inline
// data URIs) for the ones in `iconIds[kind]`.
export async function fetchAssets({ labelIds, iconIds }) {
  const version = (await fetchJson(`${DDRAGON}/api/versions.json`))[0];
  console.log(`Using Data Dragon ${version}.`);

  const out = { ddragonVersion: version };
  for (const [kind, { file, size }] of Object.entries(KINDS)) {
    const data = await fetchJson(`${DDRAGON}/cdn/${version}/data/en_US/${file}.json`);
    const byId = new Map(Object.values(data.data).map((v) => [v.id, v]));
    const entries = {};
    let icons = 0;
    for (const id of labelIds) {
      const entry = byId.get(id);
      if (!entry) continue;
      entries[id] = { name: entry.name };
      if (kind === 'units' && entry.cost) entries[id].cost = entry.cost;
      if (kind === 'augments' && entry.description) entries[id].desc = entry.description.replace(/<[^>]+>/g, '');
      if (iconIds[kind].has(id)) {
        try {
          entries[id].icon = await iconDataUri(version, entry, size);
          icons += 1;
        } catch (err) {
          console.warn(`  no icon for ${id}: ${err.message}`);
        }
      }
    }
    console.log(`  ${kind}: ${Object.keys(entries).length} named, ${icons}/${iconIds[kind].size} icons`);
    out[kind] = entries;
  }
  return out;
}
