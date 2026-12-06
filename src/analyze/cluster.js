// Groups boards into comps by what's actually on them.
//
// Naming comps by "top traits + carry" fragments one comp into many buckets
// (the same Invoker board splits by whichever unit happened to hold the most
// items). Instead this runs a k-means-style pass over unit vectors with cosine
// similarity: seed clusters from trait signatures, then repeatedly assign each
// board to its nearest cluster centroid, merge near-duplicate clusters, and
// drop clusters too small to report on.

const ITERATIONS = 8;

function boardVector(board) {
  const v = new Map();
  for (const u of board.units) v.set(u.id, u.items.length >= 2 ? 2 : 1);
  return v;
}

function norm(v) {
  let s = 0;
  for (const w of v.values()) s += w * w;
  return Math.sqrt(s);
}

function cosine(a, aNorm, b, bNorm) {
  if (!aNorm || !bNorm) return 0;
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [k, w] of small) {
    const o = large.get(k);
    if (o) dot += w * o;
  }
  return dot / (aNorm * bNorm);
}

function centroidOf(members, vectors) {
  const c = new Map();
  for (const i of members) {
    for (const [k, w] of vectors[i]) c.set(k, (c.get(k) || 0) + w);
  }
  for (const [k, w] of c) c.set(k, w / members.length);
  return { vec: c, norm: norm(c), members };
}

function traitSignature(board) {
  return [...board.traits]
    .sort((a, b) => b.style - a.style || b.numUnits - a.numUnits)
    .slice(0, 2)
    .map((t) => t.id)
    .sort()
    .join('|');
}

export function clusterBoards(boards, { minSize, assignThreshold = 0.5, mergeThreshold = 0.75 }) {
  const vectors = boards.map(boardVector);
  const norms = vectors.map(norm);

  const seeds = new Map();
  boards.forEach((b, i) => {
    const key = traitSignature(b);
    if (!seeds.has(key)) seeds.set(key, []);
    seeds.get(key).push(i);
  });
  let clusters = [...seeds.values()].filter((m) => m.length >= minSize).map((m) => centroidOf(m, vectors));

  for (let iter = 0; iter <= ITERATIONS; iter += 1) {
    const buckets = clusters.map(() => []);
    vectors.forEach((v, i) => {
      let best = -1;
      let bestSim = assignThreshold;
      clusters.forEach((c, ci) => {
        const sim = cosine(v, norms[i], c.vec, c.norm);
        if (sim > bestSim) {
          bestSim = sim;
          best = ci;
        }
      });
      if (best >= 0) buckets[best].push(i);
    });

    clusters = buckets.filter((m) => m.length >= minSize).map((m) => centroidOf(m, vectors));
    if (iter === ITERATIONS) break;

    // Merge near-duplicates, largest first, so variants of one comp collapse
    // into it rather than competing for its boards.
    clusters.sort((a, b) => b.members.length - a.members.length);
    const merged = [];
    for (const c of clusters) {
      const into = merged.find((m) => cosine(m.vec, m.norm, c.vec, c.norm) >= mergeThreshold);
      if (into) into.members.push(...c.members);
      else merged.push({ ...c, members: [...c.members] });
    }
    clusters = merged.map((m) => centroidOf(m.members, vectors));
  }

  return clusters.map((c) => c.members);
}
