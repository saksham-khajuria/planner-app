import test from 'node:test';
import assert from 'node:assert/strict';
import { stamped } from '../tools/stamp.js';
test('the offline file list and version are current (run: npm run stamp)', () => { const s = stamped(); assert.equal(s.now, s.next); });
