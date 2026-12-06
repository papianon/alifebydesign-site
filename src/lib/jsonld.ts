// JSON-LD builders (HELPER-owned). Generated from the content collections, never hand-typed per page.
// Per seo rows (data_1): WebSite + Person on every page, ProfilePage on /about, Book on /book,
// VideoObject per full talk on /speaking, ItemList of sessions on /yoga-challenge, BreadcrumbList on subpages.
// No rich result is promised for Book or the facade videos; these are for entity clarity.
// All URLs passed in must be ABSOLUTE (build them with new URL(path, Astro.site)).

import { getEntry, getCollection } from 'astro:content';
import { getImage } from 'astro:assets';
import { images } from './images';

type SiteData = {
  name: string;
  person: string;
  tagline: string;
  socials: { name: string; url: string }[];
  personLd: { jobTitle: string; description: string };
  bookLd: { name: string; datePublished: string };
  links: Record<string, string>;
};
type Video = { id: string; title: string; uploadDate: string; seconds: number };

const abs = (base: string, path = '/') => new URL(path, base).href;
const personId = (base: string) => abs(base, '/#person');
const websiteId = (base: string) => abs(base, '/#website');

/** ISO 8601 duration from seconds, e.g. 462 -> "PT7M42S". */
export function isoDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`;
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const ytWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const ytEmbed = (id: string) => `https://www.youtube.com/embed/${id}`;

export function websiteLd(site: SiteData, base: string) {
  return {
    '@type': 'WebSite', '@id': websiteId(base), url: abs(base), name: site.name,
    description: site.tagline, publisher: { '@id': personId(base) }, inLanguage: 'en',
  };
}

export function personLd(site: SiteData, base: string, imageUrl: string) {
  return {
    '@type': 'Person', '@id': personId(base), name: site.person, url: abs(base),
    image: imageUrl, jobTitle: site.personLd.jobTitle, description: site.personLd.description,
    sameAs: site.socials.map((s) => s.url),
  };
}

export function profilePageLd(site: SiteData, base: string, path: string) {
  return { '@type': 'ProfilePage', '@id': abs(base, path), url: abs(base, path), mainEntity: { '@id': personId(base) } };
}

export function bookLd(site: SiteData, base: string, imageUrl: string) {
  return {
    '@type': 'Book', name: site.bookLd.name, author: { '@id': personId(base) }, image: imageUrl,
    datePublished: site.bookLd.datePublished, url: site.links.amazon, inLanguage: 'en',
  };
}

export function videoLd(v: Video, description: string) {
  return {
    '@type': 'VideoObject', name: v.title, description, thumbnailUrl: [ytThumb(v.id)],
    uploadDate: v.uploadDate, duration: isoDuration(v.seconds), embedUrl: ytEmbed(v.id), // no contentUrl: that means the media file, which YouTube doesn't expose
  };
}

export function sessionsItemListLd(name: string, sessions: { n: number; title: string; video: string }[]) {
  return {
    '@type': 'ItemList', name,
    itemListElement: sessions.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: `Day ${s.n}: ${s.title}`, url: ytWatch(s.video) })),
  };
}

export function breadcrumbLd(base: string, pageName: string, path: string) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: abs(base) },
      { '@type': 'ListItem', position: 2, name: pageName, item: abs(base, path) },
    ],
  };
}

/** One <script type="application/ld+json"> body for a list of nodes. "<" is escaped so content can't close the tag. */
export function ldJson(nodes: object[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

// ---------- page assembler (called by the Layout)

export type PageKey = 'home' | 'about' | 'speaking' | 'coaching' | 'book' | 'yoga-challenge' | 'resources' | 'testimonials' | 'newsletter' | 'contact' | 'privacy';
const PATHS: Record<PageKey, string> = {
  home: '/', about: '/about', speaking: '/speaking', coaching: '/coaching', book: '/book',
  'yoga-challenge': '/yoga-challenge', resources: '/resources', testimonials: '/testimonials', newsletter: '/newsletter', contact: '/contact', privacy: '/privacy',
};

async function absImage(key: keyof typeof images, base: string): Promise<string> {
  const img = await getImage({ src: images[key], format: 'jpg', width: 1200 });
  return new URL(img.src, base).href;
}

/** All JSON-LD nodes for one page. Serialise with ldJson(nodes). */
export async function pageJsonLd(page: PageKey, siteUrl: URL): Promise<object[]> {
  const base = siteUrl.href;
  const site = (await getEntry('site', 'site'))!.data as unknown as SiteData & { personLd: { image: keyof typeof images }; bookLd: { image: keyof typeof images }; nav: { label: string; href: string }[] };
  const nodes: object[] = [websiteLd(site, base), personLd(site, base, await absImage(site.personLd.image, base))];
  const path = PATHS[page];
  if (page !== 'home') {
    const name = site.nav.find((n) => n.href === path)?.label ?? page;
    nodes.push(breadcrumbLd(base, name, path));
  }
  if (page === 'about') nodes.push(profilePageLd(site, base, path));
  if (page === 'book') nodes.push(bookLd(site, base, await absImage(site.bookLd.image, base)));
  if (page === 'speaking') {
    const talks = (await getCollection('talks')).sort((a, b) => a.data.order - b.data.order);
    for (const t of talks) {
      const v = (await getEntry(t.data.video))!;
      nodes.push(videoLd(v.data as Video, t.data.text));
    }
  }
  if (page === 'yoga-challenge') {
    const y = (await getEntry('yogaChallenge', 'yoga-challenge'))!.data;
    const sessions = (await getCollection('yogaSessions')).map((s) => s.data).sort((a, b) => a.n - b.n);
    nodes.push(sessionsItemListLd(y.seo.title, sessions));
  }
  return nodes;
}
