import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUD } from '../js/config.js';
import { stamped, policy } from '../tools/stamp.js';
test('the offline file list and version are current (run: npm run stamp)', () => { const s = stamped(); assert.equal(s.now, s.next); });
test('the page may only contact the sync address, and no secret key is in the code', () => { const p = policy(); assert.equal(p.now, p.next); assert.ok(!/^sb_secret_|service_role/.test(CLOUD.key)); if (CLOUD.url) assert.match(CLOUD.url, /^https:\/\/[a-z0-9]+\.supabase\.co$/); });
