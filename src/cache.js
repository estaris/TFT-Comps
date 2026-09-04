import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

// Simple disk cache keyed by an arbitrary string (hashed to a filename).
// Used for immutable data -- match details never change once played, and
// summoner->puuid lookups are stable -- so caching them avoids burning
// rate-limited API calls on reruns.
export function createCache(dir, enabled) {
  let dirEnsured = false;

  async function ensureDir() {
    if (!dirEnsured) {
      await fs.mkdir(dir, { recursive: true });
      dirEnsured = true;
    }
  }

  function keyToFile(key) {
    const hash = crypto.createHash('sha1').update(key).digest('hex');
    return path.join(dir, `${hash}.json`);
  }

  async function get(key) {
    if (!enabled) return null;
    try {
      const raw = await fs.readFile(keyToFile(key), 'utf8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async function set(key, value) {
    if (!enabled) return;
    await ensureDir();
    await fs.writeFile(keyToFile(key), JSON.stringify(value));
  }

  return { get, set };
}
