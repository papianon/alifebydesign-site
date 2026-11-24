#!/usr/bin/env node
// check-content.mjs (HELPER-owned): cross-entry rules the per-entry zod schemas can't express.
//   usage: node scripts/check-content.mjs   (runs on the JSON sources, no build needed; exit 1 on a problem)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const C = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const load = (f) => JSON.parse(readFileSync(join(C, f), 'utf8'));
const errs = [];
const uniq = (file, rows, key) => {
  const seen = new Set();
  for (const r of rows) { if (seen.has(r[key])) errs.push(`${file}: duplicate ${key} ${JSON.stringify(r[key])}`); seen.add(r[key]); }
};

const videos = load('videos.json');
uniq('videos.json', videos, 'id');
for (const f of ['talks.json', 'shorts.json', 'keynotes.json', 'testimonials.json']) {
  const rows = load(f);
  uniq(f, rows, 'id'); uniq(f, rows, 'order');
  for (const r of rows) if (r.video && !videos.some((v) => v.id === r.video)) errs.push(`${f}: ${r.id} uses video ${r.video} not in videos.json`);
}
const yoga = load('yoga-sessions.json');
uniq('yoga-sessions.json', yoga, 'n'); uniq('yoga-sessions.json', yoga, 'video');
const ns = yoga.map((s) => s.n).sort((a, b) => a - b);
ns.forEach((n, i) => { if (n !== i + 1) errs.push(`yoga-sessions.json: days must run 1..${ns.length} without gaps (found ${n} at position ${i + 1})`); });

// every video used by a page block must be registered
for (const f of ['pages/home.json', 'pages/speaking.json']) {
  const s = readFileSync(join(C, f), 'utf8');
  for (const m of s.matchAll(/"video":\s*"([^"]+)"/g)) if (!videos.some((v) => v.id === m[1])) errs.push(`${f}: video ${m[1]} not in videos.json`);
}
// unused registry entries are allowed but reported
const used = new Set([...readFileSync(join(C, 'pages/home.json'), 'utf8').matchAll(/"video":\s*"([^"]+)"/g), ...readFileSync(join(C, 'pages/speaking.json'), 'utf8').matchAll(/"video":\s*"([^"]+)"/g)].map((m) => m[1]));
for (const f of ['talks.json', 'shorts.json']) for (const r of load(f)) used.add(r.video);
const unused = videos.filter((v) => !used.has(v.id)).map((v) => v.id);

if (unused.length) console.log(`note: videos.json entries not used anywhere: ${unused.join(', ')}`);
console.log(errs.length ? `FAIL:\n${errs.join('\n')}` : `PASS: content cross-checks (${videos.length} videos, ${yoga.length} yoga days)`);
process.exit(errs.length ? 1 : 0);
