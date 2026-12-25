// Lists the app's files in sw.js and sets a version from their contents. Run before every push.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CLOUD } from '../js/config.js';
import { build } from './notify/build.js';
const root = new URL('..', import.meta.url);
const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}${e.name}/`) : [d + e.name])).filter(f => !f.includes('.DS_Store'));
const files = ['index.html', 'styles.css', 'manifest.webmanifest', ...walk('js/').filter(f => f !== 'js/version.js'), ...walk('icons/'), ...walk('fonts/').filter(f => f.endsWith('.woff2'))].sort();
// The page may talk to the sync address and nowhere else.
export function policy() { const now = readFileSync(new URL('index.html', root), 'utf8'); return { now, next: now.replace(/connect-src [^;]+;/, () => `connect-src ${CLOUD.url ? new URL(CLOUD.url).origin : "'none'"};`) }; }
export function stamped() {
  const sw = readFileSync(new URL('sw.js', root), 'utf8'), h = createHash('sha256');
  const body = sw.replace(/^const VERSION = .*$/m, '').replace(/^const FILES = .*$/m, '');
  h.update(body); for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
  return { now: sw, next: sw.replace(/^const VERSION = .*$/m, () => `const VERSION = '${h.digest('hex').slice(0, 12)}';`).replace(/^const FILES = .*$/m, () => `const FILES = ${JSON.stringify(['./', ...[...files, 'js/version.js'].sort()])};`) };
}
if (process.argv[1]?.endsWith('stamp.js')) {
  build(); const p = policy(); if (p.now !== p.next) writeFileSync(new URL('index.html', root), p.next);
  const s = stamped(); // the menu shows when this version was made; it changes only together with the version
  if (s.now !== s.next) { writeFileSync(new URL('js/version.js', root), `// Written by \`npm run stamp\`.\nexport const RELEASE = '${new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ')}';\n`); writeFileSync(new URL('sw.js', root), s.next); }
}
