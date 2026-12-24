import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { scenes as hero } from '../js/hero.js';
import { scenes as shade } from '../js/shade.js';
import { CLOUD } from '../js/config.js';
import { stamped, policy } from '../tools/stamp.js';
test('the offline file list and version are current (run: npm run stamp)', () => { const s = stamped(); assert.equal(s.now, s.next); });
test('the page may only contact the sync address, and no secret key is in the code', () => { const p = policy(); assert.equal(p.now, p.next); assert.ok(!/^sb_secret_|service_role/.test(CLOUD.key)); if (CLOUD.url) assert.match(CLOUD.url, /^https:\/\/[a-z0-9]+\.supabase\.co$/); });
test('every page has its own picture in both drawn themes', () => {
  const kinds = readdirSync(new URL('../js/blocks/', import.meta.url)).flatMap(f => [...readFileSync(new URL(`../js/blocks/${f}`, import.meta.url), 'utf8').matchAll(/^PAGES\.(\w+) =/gm)].map(m => m[1]));
  assert.ok(kinds.length > 5); for (const k of [...kinds, 'work', 'life', 'calendar', 'money', 'own0', 'own1', 'own2', 'own3']) for (const scenes of [hero, shade]) assert.ok(scenes.includes(k), k);
});
