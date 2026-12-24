// Lists the app's files in sw.js and sets a version from their contents. Run before every push.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('..', import.meta.url);
const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}${e.name}/`) : [d + e.name])).filter(f => !f.includes('.DS_Store'));
const files = ['index.html', 'styles.css', 'manifest.webmanifest', ...walk('js/'), ...walk('icons/'), ...walk('fonts/').filter(f => f.endsWith('.woff2'))].sort();
export function stamped() {
  const sw = readFileSync(new URL('sw.js', root), 'utf8'), h = createHash('sha256');
  const body = sw.replace(/^const VERSION = .*$/m, '').replace(/^const FILES = .*$/m, '');
  h.update(body); for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
  return { now: sw, next: sw.replace(/^const VERSION = .*$/m, () => `const VERSION = '${h.digest('hex').slice(0, 12)}';`).replace(/^const FILES = .*$/m, () => `const FILES = ${JSON.stringify(['./', ...files])};`) };
}
if (process.argv[1]?.endsWith('stamp.js')) writeFileSync(new URL('sw.js', root), stamped().next);
