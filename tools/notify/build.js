// Puts the rules and the sender into one file to paste into Supabase. Run by `npm run stamp`.
import { readFileSync, writeFileSync } from 'node:fs';
import { CLOUD } from '../../js/config.js';
const at = f => new URL(f, import.meta.url), read = f => readFileSync(at(f), 'utf8'), OUT = 'function.js', SQL = 'setup.sql';
export function built() {
  const src = ['../../js/logic.js', '../../js/remind.js', 'webpush.js', 'server.js'].map(f => read(f).replace(/^import .*\n/gm, '').replace(/^export /gm, '')).join('\n');
  const sql = read(SQL);
  return { now: read(OUT), next: `// The "notify" Edge Function. Made by \`npm run stamp\` from js/logic.js, js/remind.js and tools/notify: do not edit it here.\n${src}\nDeno.serve(req => serve(req, { env: k => Deno.env.get(k) || '' }));\n`, sql, sqlNext: sql.replace(/https:\/\/[a-z0-9]+\.supabase\.co/, () => CLOUD.url).replace(/'sb_publishable_[^']*'/, () => `'${CLOUD.key}'`) };
}
export function build() { const b = built(); if (b.now !== b.next) writeFileSync(at(OUT), b.next); if (b.sql !== b.sqlNext) writeFileSync(at(SQL), b.sqlNext); }
