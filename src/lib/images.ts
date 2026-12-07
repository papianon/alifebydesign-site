// Image keys the content files may reference ("photo": "hero"). Only these exist; the schema enum uses imageKeys.
import hero from "../assets/img/hero.jpg";
import heroSm from "../assets/img/hero-sm.jpg";
import about from "../assets/img/about.jpg";
import speak from "../assets/img/speak.jpg";
import puzzle from "../assets/img/puzzle.jpg";
import bookCover from "../assets/img/book-cover.jpg";
import yogiLogo from "../assets/img/yogi-logo.jpg";
import sunday001 from "../assets/img/sunday-001.jpg";
import coachingHero from "../assets/img/coaching-hero.jpg";

export const images = { hero, hero_sm: heroSm, about, speak, puzzle, book_cover: bookCover, yogi_logo: yogiLogo, sunday_001: sunday001, coaching_hero: coachingHero } as const;
export type ImageKey = keyof typeof images;
export const imageKeys = Object.keys(images) as [ImageKey, ...ImageKey[]];
