import { readFile, writeFile } from 'fs/promises';
import path from 'path';

import { loadConfig } from '../src/config.js';
import { useEnvProxy } from '../src/net.js';
import { fetchAssets } from '../src/assets/ddragon.js';

// Names and icons from Data Dragon for everything stats.json shows. Icons are
// inlined so the site has no runtime dependency on Riot's CDN.
async function main() {
  useEnvProxy();
  const config = loadConfig();
  const stats = JSON.parse(await readFile(path.join(config.dataDir, 'stats.json'), 'utf8'));

  const iconIds = { units: new Set(), items: new Set(), traits: new Set(), augments: new Set() };
  for (const comp of stats.comps) {
    comp.units.forEach((u) => iconIds.units.add(u.id));
    comp.traits.forEach((t) => iconIds.traits.add(t.id));
    for (const it of comp.itemization) {
      iconIds.units.add(it.unitId);
      it.items.forEach((i) => iconIds.items.add(i.id));
      for (const b of [it.coreBuild, it.bestBuild]) b?.items.forEach((i) => iconIds.items.add(i));
    }
  }
  for (const line of stats.lines) {
    const kind = { star3: 'units', emblem: 'items', augment: 'augments', trait: 'traits' }[line.type];
    iconIds[kind].add(line.id);
    [...line.adds, ...line.drops].forEach((u) => iconIds.units.add(u));
  }

  const assets = await fetchAssets({ labelIds: Object.keys(stats.labels), iconIds });
  const outFile = path.join(config.dataDir, 'assets.json');
  await writeFile(outFile, JSON.stringify(assets));
  console.log(`Wrote ${outFile}.`);
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
