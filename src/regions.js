// Maps a platform routing value (used by league-v1 / summoner-v1) to the
// regional routing value used by match-v1 / account-v1.
//
// NOTE: Riot has periodically re-shuffled which platforms route to which
// region (e.g. OCE moving between "americas" and "sea"). Double-check
// https://developer.riotgames.com/apis#tft-match-v1 if matches start
// returning 404/400s for your platform.
const PLATFORM_TO_REGION = {
  NA1: 'americas',
  BR1: 'americas',
  LA1: 'americas',
  LA2: 'americas',
  OC1: 'americas',

  EUW1: 'europe',
  EUN1: 'europe',
  TR1: 'europe',
  RU: 'europe',

  KR: 'asia',
  JP1: 'asia',

  PH2: 'sea',
  SG2: 'sea',
  TH2: 'sea',
  TW2: 'sea',
  VN2: 'sea',
};

export function platformToRegion(platform) {
  const region = PLATFORM_TO_REGION[platform.toUpperCase()];
  if (!region) {
    throw new Error(
      `Unknown platform "${platform}". Add it to PLATFORM_TO_REGION in src/regions.js.`
    );
  }
  return region;
}
