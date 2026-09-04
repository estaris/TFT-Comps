import { readFileSync } from 'fs';

// Step 5: load the user-maintained comp archetype definitions.
export function loadArchetypes(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  const archetypes = parsed.archetypes || [];
  if (archetypes.length === 0) {
    console.warn(
      `No archetypes defined in ${filePath} -- every participant will be bucketed as "Other". ` +
        'See the file for the schema and fill in real comps for the current patch.'
    );
  }
  return archetypes;
}

// Classifies one participant into the best-matching archetype by the
// fraction of that archetype's core traits/units the participant has
// active/owns. Falls back to "Other" below minScore.
export function classifyParticipant(participant, archetypes, minScore) {
  const activeTraits = new Set(
    participant.traits.filter((t) => t.tierCurrent > 0).map((t) => t.name)
  );
  const units = new Set(participant.units.map((u) => u.characterId));

  let best = null;
  for (const archetype of archetypes) {
    const coreTraits = archetype.coreTraits || [];
    const coreUnits = archetype.coreUnits || [];
    const total = coreTraits.length + coreUnits.length;
    if (total === 0) continue;

    const matched =
      coreTraits.filter((t) => activeTraits.has(t)).length +
      coreUnits.filter((u) => units.has(u)).length;
    const score = matched / total;

    if (!best || score > best.score) {
      best = { name: archetype.name, score };
    }
  }

  if (!best || best.score < minScore) return 'Other';
  return best.name;
}
