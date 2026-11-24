// renderInline: the ONLY way to turn a "rich" content string into HTML (HELPER-owned).
// Input has already passed the schema (src/content.config.ts): no < or >, link targets allow-listed.
// It escapes everything, then converts exactly three tokens:
//   [label](href) -> <a href="...">label</a>   (external targets get target="_blank" rel="noopener")
//   *text*        -> <em>text</em>
//   {text}        -> <span class="gold-text">text</span>
// Use with set:html, e.g. <h1 set:html={renderInline(page.hero.heading, site.links)} />

export type Links = Record<string, string>;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Resolve a content href: "link:<key>" -> site.links[key]; others unchanged. Throws on an unknown key (fails the build). */
export function resolveHref(href: string, links: Links): string {
  if (!href.startsWith('link:')) return href;
  const url = links[href.slice(5)];
  if (!url) throw new Error(`unknown link key: ${href}`);
  return url;
}

/** External = leaves the site (https://...) or is the speaker-kit PDF (opens in a new tab, like v3). */
export function isExternal(resolved: string): boolean {
  return /^https:\/\//.test(resolved) || /\.pdf$/.test(resolved);
}

/** Attributes for an <a>: { href, target?, rel? }. */
export function linkAttrs(href: string, links: Links): { href: string; target?: string; rel?: string } {
  const r = resolveHref(href, links);
  return isExternal(r) ? { href: r, target: '_blank', rel: 'noopener' } : { href: r };
}

function inlineMarks(s: string): string {
  return s
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\{([^{}]+)\}/g, '<span class="gold-text">$1</span>');
}

export function renderInline(src: string, links: Links): string {
  const out: string[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of src.matchAll(re)) {
    out.push(inlineMarks(esc(src.slice(last, m.index))));
    const a = linkAttrs(m[2], links);
    const extra = a.target ? ` target="${a.target}" rel="${a.rel}"` : '';
    out.push(`<a href="${esc(a.href)}"${extra}>${inlineMarks(esc(m[1]))}</a>`);
    last = m.index! + m[0].length;
  }
  out.push(inlineMarks(esc(src.slice(last))));
  return out.join('');
}
