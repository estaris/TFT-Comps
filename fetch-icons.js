import { writeFile } from 'fs/promises';
import { ProxyAgent, setGlobalDispatcher } from 'undici';

import { fetchIcons } from './src/steps/fetchIcons.js';

// Fetches real champion/item/trait icons from Data Dragon for everything
// seen in the match cache, and writes them to ICONS_OUTPUT_FILE as base64
// data URIs keyed by the same prettified names comps.json already uses.
// Separate from index.js (and doesn't need RIOT_API_KEY) because Data
// Dragon has none of the Riot API's rate limits, and icons only need
// refreshing when the set/patch does -- not on every comps.json run.
//
// Requires network access to ddragon.leagueoflegends.com. Unlike the Riot
// API hosts, this environment only allows that host through its outbound
// HTTP(S) proxy -- and Node's native fetch doesn't honor HTTPS_PROXY on its
// own, so point it at the proxy explicitly when one is configured.
const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
if (proxyUrl) setGlobalDispatcher(new ProxyAgent(proxyUrl));

const cacheDir = process.env.CACHE_DIR || '.cache';
const iconsOutputFile = process.env.ICONS_OUTPUT_FILE || 'icons.json';

async function main() {
  const icons = await fetchIcons({ cacheDir });
  await writeFile(iconsOutputFile, JSON.stringify(icons, null, 2));
  console.log(`Wrote icons to ${iconsOutputFile}.`);
}

main().catch((err) => {
  console.error('Fatal error:', err.stack || err.message);
  process.exitCode = 1;
});
