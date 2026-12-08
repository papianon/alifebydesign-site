// Content collections for alifebydesign-site (HELPER-owned; see data_1 fw-10/fw-11).
// Every editable word and video id lives in src/content/**.json and is checked here at build time.
// The Telegram edit belt may only change those JSON files; this file, components, pages and config are off-limits.
//
// Inline markup allowed inside "rich" strings (rendered by src/lib/inline.ts, everything else is escaped):
//   *text*          -> <em>text</em>
//   {text}          -> <span class="gold-text">text</span>   (headings)
//   [label](href)   -> <a href>, href checked by HREF below
import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

// ---------- shared rules
export const IMAGE_KEYS = ['hero', 'hero_sm', 'about', 'speak', 'puzzle', 'book_cover', 'yogi_logo', 'sunday_001', 'coaching_hero'] as const;
export const LINK_KEYS = ['amazon', 'kitOneSheet', 'kitPortfolio', 'schedule', 'eyj', 'eyjYoutube', 'eyjDisclaimer', 'youtube', 'youtubeShorts'] as const;
const ALLOWED_HOSTS = [
  'www.amazon.com', 'amazon.com', 'alifebydesign.online', 'everydayyogijourney.com', 'www.youtube.com', 'youtube.com',
  'www.instagram.com', 'www.facebook.com', 'www.linkedin.com', 'www.tiktok.com', 'calendly.com', 'drive.google.com',
];
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const NO_HTML = (s: string) => !/[<>]/.test(s);

// plain text: no HTML characters at all
const text = (max: number) => z.string().min(1).max(max).refine(NO_HTML, 'no < or > allowed');
// rich text: plain text + the inline markup above; every [label](href) target must pass HREF
const rich = (max: number) =>
  text(max).refine((s) => [...s.matchAll(/\]\(([^)\s]+)\)/g)].every((m) => isHref(m[1])), 'link target not allowed');

function isHref(h: string): boolean {
  if (/^\/(?:[a-z0-9-]+)?(?:\?reason=(?:speaking|coaching|newsletter|other))?$/.test(h)) return true; // internal page
  if (/^#[a-z0-9-]+$/.test(h)) return true; // in-page anchor
  if (h.startsWith('link:')) return (LINK_KEYS as readonly string[]).includes(h.slice(5)); // site.json links
  try {
    const u = new URL(h);
    return u.protocol === 'https:' && ALLOWED_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}
const href = z.string().refine(isHref, 'href must be an internal path, #anchor, link:<key> or an allow-listed https URL');
const https = z.string().refine((h) => h.startsWith('https://') && isHref(h), 'allow-listed https URL only');

const cta = z.object({ label: text(60), href }).strict();
const image = z.object({ key: z.enum(IMAGE_KEYS), alt: text(160), position: z.string().regex(/^\d{1,3}% \d{1,3}%$/).optional() }).strict();
const seo = z.object({ title: text(70), description: text(200) }).strict();
const videoRef = z.object({ video: reference('videos'), label: text(80), caption: text(100) }).strict();
const quoteBlock = z.object({ source: text(80), text: text(300) }).strict();
const paragraphs = (n: number, max = 700) => z.array(rich(max)).min(1).max(n);

// ---------- single-file collections (one JSON file each)
const page = (name: string, schema: z.ZodTypeAny) =>
  defineCollection({ loader: glob({ pattern: `${name}.json`, base: './src/content/pages' }), schema });

const site = defineCollection({
  loader: glob({ pattern: 'site.json', base: './src/content' }),
  schema: z.object({
    name: text(40), person: text(40), tagline: text(80), menuLabel: text(20),
    nav: z.array(cta).min(3).max(9),
    footer: z.object({
      explore: z.object({ heading: text(30), links: z.array(cta).max(8) }).strict(),
      quick: z.object({ heading: text(30), links: z.array(cta).max(8) }).strict(),
      newsletter: z.object({ heading: text(30), text: text(120), cta }).strict(),
      copyright: text(80), privacy: cta,
    }).strict(),
    links: z.object({
      amazon: https, kitOneSheet: z.union([z.string().regex(/^\/[a-z0-9-]+\.pdf$/), https]), kitPortfolio: z.union([z.string().regex(/^\/[a-z0-9-]+\.pdf$/), https]), schedule: https, eyj: https, eyjYoutube: https,
      eyjDisclaimer: https, youtube: https, youtubeShorts: https,
    }).strict(),
    socials: z.array(z.object({ name: z.enum(['YouTube', 'Instagram', 'Facebook', 'LinkedIn', 'TikTok']), url: https }).strict()).max(5),
    personLd: z.object({ jobTitle: text(80), description: text(200), image: z.enum(IMAGE_KEYS) }).strict(),
    bookLd: z.object({ name: text(100), image: z.enum(IMAGE_KEYS), datePublished: z.string().regex(/^\d{4}(-\d{2}){0,2}$/) }).strict(),
    notFound: z.object({ seo, heading: text(60), text: text(200), cta }).strict(),
  }).strict(),
});

const home = page('home', z.object({
  seo,
  hero: z.object({ eyebrow: text(80), heading: rich(80), lede: rich(300), roles: z.array(text(30)).max(6), ctas: z.array(cta).max(3), image }).strict(),
  question: z.object({ eyebrow: text(60), quote: text(60), paragraphs: paragraphs(8), sign: text(120), video: videoRef }).strict(),
  impact: z.object({ heading: z.array(text(80)).min(1).max(2), paragraphs: paragraphs(3, 400), cta }).strict(),
  philosophy: z.object({ eyebrow: text(60), heading: rich(100), paragraphs: paragraphs(4), cta, image }).strict(),
  ways: z.object({
    eyebrow: text(60), heading: text(80), intro: text(200),
    items: z.array(z.object({
      num: text(40), heading: text(40), text: text(200), go: text(40), href,
      image: image.optional(), icon: z.string().max(4).optional(),
    }).strict().refine((w) => !!w.image !== !!w.icon, 'exactly one of image or icon')).min(1).max(4),
  }).strict(),
  newsletter: z.object({ eyebrow: text(60), heading: text(80), text: text(200), cta }).strict(),
}).strict());

const about = page('about', z.object({
  seo,
  hero: z.object({ eyebrow: text(60), heading: rich(100), lede: rich(300), image }).strict(),
  chapters: z.array(z.object({
    label: text(40), heading: text(80).optional(), stat: text(20).optional(),
    paragraphs: paragraphs(10), lives: z.array(text(40)).max(30).optional(), after: paragraphs(4).optional(), note: text(160).optional(),
  }).strict()).min(1).max(12),
  closing: z.object({ heading: text(80), text: text(200), ctas: z.array(cta).max(3) }).strict(),
}).strict());

const speaking = page('speaking', z.object({
  seo,
  hero: z.object({ eyebrow: text(40), heading: rich(80), quote: text(300), text: rich(400), ctas: z.array(cta).max(3), video: videoRef, videoText: text(300) }).strict(),
  talks: z.object({ eyebrow: text(60), heading: text(80), intro: text(300) }).strict(),
  shorts: z.object({ eyebrow: text(60), heading: text(80), intro: text(300), more: cta }).strict(),
  keynotes: z.object({ eyebrow: text(60), heading: text(80), intro: text(300) }).strict(),
  style: z.object({ eyebrow: text(60), heading: text(80), paragraphs: paragraphs(4), idealForLabel: text(40), idealFor: z.array(text(60)).max(12), image }).strict(),
  testimonials: z.object({ eyebrow: text(60), heading: text(60) }).strict(),
  kit: z.object({
    eyebrow: text(60), heading: text(80), text: text(300), text2: text(300).optional(), ctas: z.array(cta).min(1).max(3),
    booking: z.object({ heading: text(80), text: text(200), ctas: z.array(cta).max(3) }).strict(),
  }).strict(),
  fromBook: quoteBlock,
}).strict());

const coaching = page('coaching', z.object({
  seo,
  hero: z.object({ eyebrow: text(60), heading: rich(80), quote: text(400), sign: text(40), ctas: z.array(cta).max(3), image }).strict(),
  tracks: z.object({
    eyebrow: text(60), heading: text(100), intro: text(200), cta,
    items: z.array(z.object({ num: text(4), heading: text(60), text: text(200), focus: z.array(text(40)).max(4) }).strict()).min(1).max(3),
  }).strict(),
  steps: z.object({ eyebrow: text(60), heading: text(80), items: z.array(z.object({ heading: text(60), text: text(300) }).strict()).max(5) }).strict(),
  testimonials: z.object({ eyebrow: text(60), heading: text(80) }).strict(),
  form: z.object({
    eyebrow: text(40), heading: text(80), text: text(200), fromVideo: quoteBlock,
    nameLabel: text(40), emailLabel: text(40), topicsLabel: text(60), topics: z.array(text(40)).max(10),
    messageLabel: text(80), submit: text(30), alt: cta, notice: text(160), error: text(160), invalid: text(160),
  }).strict(),
}).strict());

const book = page('book', z.object({
  seo,
  hero: z.object({ eyebrow: text(40), heading: rich(100), lede: rich(300), text: rich(600), ctas: z.array(cta).max(3), image }).strict(),
  video: z.object({ heading: text(100), text: text(300), video: videoRef }).strict(),
  inside: z.object({ eyebrow: text(60), heading: text(100), items: z.array(z.object({ meta: text(40), heading: text(40), text: text(200) }).strict()).max(6) }).strict(),
  chapters: z.object({ eyebrow: text(60), heading: text(80), items: z.array(rich(80)).length(23), note: text(100) }).strict(),
  // pull quotes must be verbatim and carry their source (not displayed)
  quotes: z.array(z.object({ text: text(200), source: text(200) }).strict()).max(6),
  testimonials: z.object({ eyebrow: text(60), heading: text(80) }).strict(),
  cta,
}).strict());

const yogaChallenge = page('yoga-challenge', z.object({
  seo,
  hero: z.object({ eyebrow: text(60), heading: rich(80), lede: rich(300), text: rich(400) }).strict(),
  fromBook: quoteBlock,
  intro: z.object({ eyebrow: text(60), heading: text(80), text: text(200), video: z.string().regex(YT_ID), label: text(100) }).strict(),
  disclaimer: z.object({ lead: text(40), text: text(400), agree: text(80), hint: text(100), full: cta }).strict(),
  dayLabel: text(10),
  more: rich(300),
}).strict());

const resources = page('resources', z.object({
  seo,
  hero: z.object({ eyebrow: text(40), heading: rich(80), lede: text(200) }).strict(),
  filters: z.array(z.object({ id: z.enum(['all', 'read', 'practice', 'watch', 'connect']), label: text(20) }).strict()).max(5),
  items: z.array(z.object({
    category: z.enum(['read', 'practice', 'watch', 'connect']), image: z.enum(IMAGE_KEYS).optional(), icon: z.string().max(4).optional(),
    title: text(60), text: text(200), cta,
  }).strict().refine((r) => !!r.image !== !!r.icon, 'exactly one of image or icon')).max(16),
}).strict());

const contact = page('contact', z.object({
  seo,
  hero: z.object({ eyebrow: text(40), heading: rich(60), lede: text(300) }).strict(),
  form: z.object({
    firstNameLabel: text(40), lastNameLabel: text(40), emailLabel: text(40), orgLabel: text(40), reasonsLabel: text(60),
    reasons: z.array(z.object({ value: z.enum(['speaking', 'coaching', 'newsletter', 'other']), label: text(40) }).strict()).max(4),
    messageLabel: text(40), consent: text(200), submit: text(30), notice: text(160), error: text(160), invalid: text(160),
  }).strict(),
  cards: z.array(z.object({ meta: text(40), heading: text(40), text: text(120), cta }).strict()).max(4),
  followLabel: text(40),
}).strict());

const testimonialsPage = page('testimonials', z.object({
  seo,
  hero: z.object({ eyebrow: text(60), heading: rich(100), lede: rich(300) }).strict(),
  list: z.object({ eyebrow: text(60), heading: text(80) }).strict(),
  closing: z.object({ heading: text(80), text: text(200), ctas: z.array(cta).max(3) }).strict(),
}).strict());

const newsletterPage = page('newsletter', z.object({
  seo,
  hero: z.object({ eyebrow: text(40), heading: rich(60), subheading: text(80), text: text(300), subscribe: cta, slogan: text(80) }).strict(),
  editions: z.object({
    eyebrow: text(40), heading: text(40), label: text(20),
    items: z.array(z.object({ number: text(6), date: text(30), title: text(80), text: text(600), image: image.optional(), href: href.optional() }).strict()).min(1).max(30),
  }).strict(),
}).strict());

// One entry per issue of The Sunday Perspective; rendered by src/components/Edition.astro on its own page /<id>.
const editions = defineCollection({
  loader: file('src/content/editions.json'),
  schema: z.object({
    id: z.string().regex(/^sunday-perspective-\d{3}$/), number: z.string().regex(/^\d{3}$/),
    date: text(30), isoDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title: text(80), description: text(200), author: text(60), image,
    pdf: z.string().regex(/^\/[a-z0-9-]+\.pdf$/).optional(),
    intro: z.array(text(1500)).min(1).max(6),
    sections: z.array(z.object({
      kicker: text(60).optional(), heading: text(100),
      blocks: z.array(z.discriminatedUnion('type', [
        z.object({ type: z.literal('p'), text: text(1500) }).strict(),
        z.object({ type: z.literal('quote'), text: text(300) }).strict(),
      ])).min(1).max(30),
    }).strict()).min(1).max(8),
    challenge: z.array(text(1500)).min(1).max(6),
    question: text(300),
    closing: z.array(text(300)).min(1).max(4),
    signoff: z.object({ name: text(60), roles: text(120) }).strict(),
    outro: z.object({ title: text(60), subtitle: text(80), text: text(200), site: text(60), tagline: text(120) }).strict(),
  }).strict(),
});

const privacy = page('privacy', z.object({
  seo, heading: text(40), paragraphs: paragraphs(10, 1200),
}).strict());

// ---------- list collections (arrays with unique "id")
// getCollection() returns entries sorted by id, NOT file order: sort by `order` (yogaSessions: by `n`).
const videos = defineCollection({
  loader: file('src/content/videos.json'),
  schema: z.object({
    id: z.string().regex(YT_ID), title: text(200),
    uploadDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), seconds: z.number().int().positive().max(6 * 3600),
  }).strict(),
});

const talks = defineCollection({
  loader: file('src/content/talks.json'),
  schema: z.object({ id: z.string().regex(/^[a-z0-9-]+$/), order: z.number().int().min(1).max(99), video: reference('videos'), title: text(80), minutes: z.number().int().min(1).max(300), text: text(240) }).strict(),
});

const shorts = defineCollection({
  loader: file('src/content/shorts.json'),
  schema: z.object({ id: z.string().regex(/^[a-z0-9-]+$/), order: z.number().int().min(1).max(99), video: reference('videos'), caption: text(80) }).strict(),
});

const keynotes = defineCollection({
  loader: file('src/content/keynotes.json'),
  schema: z.object({ id: z.string().regex(/^[a-z0-9-]+$/), order: z.number().int().min(1).max(99), meta: text(30), title: text(60), text: text(300) }).strict(),
});

const testimonials = defineCollection({
  loader: file('src/content/testimonials.json'),
  // quote and/or fbVideo. fbVideo.fb = a public Facebook video/reel URL (played in the on-page overlay); thumb = a file in public/img/testimonials/.
  // speaking: true = also shown in the Speaking page's Testimonials section (the Testimonials page shows all).
  schema: z.object({
    id: z.string().regex(/^[a-z0-9-]+$/), order: z.number().int().min(1).max(99), quote: text(1000).optional(), name: text(80), role: text(120).optional(),
    fbVideo: z.object({
      fb: z.string().regex(/^https:\/\/www\.facebook\.com\/(reel\/\d+|[A-Za-z0-9.]+\/videos\/[^\s"<>]+)\/?$/),
      thumb: z.string().regex(/^\/img\/testimonials\/[a-z0-9-]+\.(jpg|webp|png)$/), label: text(100),
    }).strict().optional(),
    logo: z.string().regex(/^\/img\/testimonials\/[a-z0-9-]+\.(jpg|webp|png)$/).optional(),
    speaking: z.boolean().optional(),
    coaching: z.boolean().optional(),
    book: z.boolean().optional(),
  }).strict().refine((t) => !!(t.quote || t.fbVideo), 'a testimonial needs a quote or a video'),
});

const yogaSessions = defineCollection({
  loader: file('src/content/yoga-sessions.json'),
  schema: z.object({
    id: z.string().regex(/^day-\d{1,2}$/), n: z.number().int().min(1).max(90), title: text(80),
    level: z.enum(['Beginner', 'Moderate']), minutes: z.number().int().min(1).max(90), video: z.string().regex(YT_ID),
  }).strict().refine((s) => s.id === `day-${s.n}`, 'id must be day-<n>'),
});

export const collections = {
  site, home, about, speaking, coaching, book, yogaChallenge, resources, testimonialsPage, newsletterPage, contact, privacy,
  videos, talks, shorts, keynotes, testimonials, yogaSessions, editions,
};
