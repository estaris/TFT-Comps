// Fallback display names for Riot's internal IDs (e.g. "TFT16_KhaZix" ->
// "Kha Zix", "TFT_Item_InfinityEdge" -> "Infinity Edge"). The site prefers
// Data Dragon's official names from assets.json and only uses these when an
// ID has no Data Dragon entry.
export function prettifyId(id) {
  if (!id) return id;
  let s = id;
  s = s.replace(/^TFT\d*_(Item|Augment)_/i, '');
  s = s.replace(/_(AD|AP|AR|Base|Small)$/i, '');
  s = s.replace(/^[A-Z0-9]{1,6}_/, '');
  s = s.replace(/(^|_)\d+(?=_|$)/g, '$1').replace(/^_+|_+$/g, '');
  s = s.replace(/(\D)\d+$/, '$1');
  s = s.replace(/EmblemItem$|Emblem$/i, ' Emblem');

  const words = s
    .split(/[_\s]+/)
    .filter(Boolean)
    .flatMap((seg) => seg.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])|\d+/g) || [seg]);
  return words.length ? words.join(' ') : id;
}
