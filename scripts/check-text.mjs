#!/usr/bin/env node
// check-text.mjs (HELPER-owned): the copy in v3 was fact-checked line by line, so the Astro port must not
// change a word by accident. Compares the VISIBLE TEXT (and image alt texts) of every page in
// reference/v3.html with the built site in dist/, word by word, and fails (exit 1) on any difference that
// is not listed in scripts/text-allow.json.
//   usage: npm run build && node scripts/check-text.mjs [distDir]
// Parts v3 rendered with JavaScript (yoga session cards, resource cards) are checked against v3's own data.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.argv[2] || join(ROOT, 'dist');
const V3 = readFileSync(join(ROOT, 'reference', 'v3.html'), 'utf8');
const ALLOW = existsSync(join(ROOT, 'scripts', 'text-allow.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'scripts', 'text-allow.json'), 'utf8')) : {};

// v3 hash route -> built file (build.format "file", trailingSlash "never")
const PAGES = { '/': 'index.html', '/about': 'about.html', '/speaking': 'speaking.html', '/coaching': 'coaching.html',
  '/book': 'book.html', '/yoga': 'yoga-challenge.html', '/resources': 'resources.html', '/contact': 'contact.html', '/privacy': 'privacy.html' };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+|#39);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENT[e.toLowerCase()] ?? m;
});
function strip(html) {
  return html
    .replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
}
const words = (html) => decode(strip(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
const alts = (html) => [...strip(html).matchAll(/<img\b[^>]*?\balt="([^"]*)"/gi)].map((m) => decode(m[1])).filter(Boolean).sort();

function between(html, startRe, endTag) {
  const m = html.match(startRe);
  if (!m) return '';
  const i = m.index;
  const j = html.indexOf(endTag, i);
  return j < 0 ? html.slice(i) : html.slice(i, j + endTag.length);
}
// v3 pages are sibling <div class="page" data-page="...">; cut at the next page / </main>
function v3Page(path) {
  const start = V3.indexOf(`<div class="page" data-page="${path}">`);
  if (start < 0) throw new Error(`v3 page ${path} not found`);
  const next = V3.indexOf('<div class="page" data-page="', start + 10);
  const end = next > 0 ? next : V3.indexOf('</main>', start);
  return V3.slice(start, end);
}

// v3's JS-rendered data (yoga cards, resource cards), as the text v3 showed for them
function v3Dynamic() {
  const yoga = JSON.parse(V3.match(/const YOGA=(\[[\s\S]*?\]);/)[1]);
  // each resource card renders: icon (if no image), title, text, cta
  const res = [...V3.matchAll(/\{c:"[a-z]+",(img|ico):(?:"([^"]*)"|[A-Za-z_.]+),t:"([^"]*)",d:"([^"]*)",cta:"([^"]*)"/g)]
    .map((m) => [...(m[1] === 'ico' ? [m[2]] : []), m[3], m[4], m[5]]);
  return {
    '/yoga': yoga.flatMap((s) => [`${s.min} min`, `Day ${s.n} · ${s.title}`, s.level]).join(' '),
    '/resources': ['All Read Practice Watch Connect', ...res.flatMap((r) => r)].join(' '),
  };
}

// word-level LCS diff -> list of {type:'add'|'del', text, at}
function diff(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  const push = (type, w, at) => { const l = out[out.length - 1]; if (l && l.type === type && l.end === at) { l.text += ' ' + w; l.end = at + 1; } else out.push({ type, text: w, at, end: at + 1 }); };
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', a[i], i); i++; } else { push('add', b[j], j); j++; }
  }
  while (i < n) { push('del', a[i], i); i++; }
  while (j < m) { push('add', b[j], j); j++; }
  return out;
}

const allowed = (key, type, text) => (ALLOW[key]?.[type] || []).some((s) => text.includes(s) || s.includes(text));
let problems = 0;
function compare(key, v3html, newhtml, dynamic = '') {
  if (!newhtml) { console.log(`✗ ${key}: missing in build`); problems++; return; }
  const a = words(v3html), b = words(newhtml);
  const issues = [];
  for (const d of diff(a, b)) {
    if (d.type === 'add' && dynamic && dynamic.includes(d.text)) continue; // JS-rendered in v3, static now
    if (allowed(key, d.type, d.text)) continue;
    const ctx = (d.type === 'del' ? a : b).slice(Math.max(0, d.at - 6), d.at).join(' ');
    issues.push(`  ${d.type === 'add' ? '+ added  ' : '- removed'} "${d.text}"   (after: …${ctx})`);
  }
  const aa = alts(v3html), ba = alts(newhtml);
  for (const x of aa.filter((x) => !ba.includes(x))) if (!allowed(key, 'altDel', x)) issues.push(`  - alt removed "${x}"`);
  for (const x of ba.filter((x) => !aa.includes(x))) if (!allowed(key, 'altAdd', x)) issues.push(`  + alt added   "${x}"`);
  if (issues.length) { problems += issues.length; console.log(`✗ ${key}: ${issues.length} difference(s)\n${issues.join('\n')}`); }
  else console.log(`✓ ${key}: text identical (${b.length} words)`);
}

const dyn = v3Dynamic();
const v3Header = between(V3, /<header class="site">/, '</header>');
const v3Footer = between(V3, /<footer class="site">/, '</footer>');
let first = true;
for (const [path, file] of Object.entries(PAGES)) {
  const f = join(DIST, file);
  const html = existsSync(f) ? readFileSync(f, 'utf8') : '';
  const main = between(html, /<main\b[^>]*>/, '</main>');
  compare(`page ${path}`, v3Page(path), main, dyn[path] || '');
  if (first && html) { // header + footer are shared: check once
    compare('header', v3Header, between(html, /<header\b[^>]*>/, '</header>'));
    compare('footer', v3Footer, between(html, /<footer\b[^>]*>/, '</footer>'));
    first = false;
  }
}
if (!existsSync(join(DIST, '404.html'))) { console.log('✗ 404.html missing in build'); problems++; }
console.log(problems ? `\nFAIL: ${problems} unexpected difference(s). Fix the port or list intended changes in scripts/text-allow.json.` : '\nPASS: all pages match v3 text.');
process.exit(problems ? 1 : 0);
