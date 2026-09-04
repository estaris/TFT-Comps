// Step 2: attach a PUUID to every apex-tier ladder entry.
//
// Recent TFT League entries already include `puuid` directly; this falls
// back to a summoner-v1 lookup by summonerId for API responses/versions
// that only provide summonerId, so the script works either way.
export async function attachPuuids({ entries, riotFetch, config, cache }) {
  const base = `https://${config.platform.toLowerCase()}.api.riotgames.com`;
  const results = [];

  for (const entry of entries) {
    if (entry.puuid) {
      results.push(entry);
      continue;
    }

    if (!entry.summonerId) {
      console.warn(
        `Skipping ladder entry with neither puuid nor summonerId: ${JSON.stringify(entry)}`
      );
      continue;
    }

    const cacheKey = `summoner:${config.platform}:${entry.summonerId}`;
    let summoner = await cache.get(cacheKey);
    if (!summoner) {
      const url = `${base}/tft/summoner/v1/summoners/${entry.summonerId}`;
      summoner = await riotFetch(url);
      await cache.set(cacheKey, summoner);
    }

    results.push({ ...entry, puuid: summoner.puuid });
  }

  return results;
}
