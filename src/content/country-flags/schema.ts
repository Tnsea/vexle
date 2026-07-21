import { z } from "zod";

const metadataSchema = z.object({
  title: z.string().min(30).max(70),
  description: z.string().min(110).max(180),
  h1: z.string().min(12).max(90),
  ogTitle: z.string().min(20).max(90),
  ogDescription: z.string().min(80).max(200),
}).strict();

const sectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  heading: z.string().min(4).max(100),
  paragraphs: z.array(z.string().min(80).max(900)).min(1).max(5),
  bullets: z.array(z.string().min(25).max(320)).max(8).default([]),
}).strict();

const faqSchema = z.object({
  question: z.string().min(15).max(140),
  answer: z.string().min(80).max(650),
}).strict();

const sourceSchema = z.object({
  title: z.string().min(4).max(180),
  publisher: z.string().min(2).max(120),
  url: z.string().url(),
  tier: z.enum(["primary", "secondary"]),
}).strict();

export const countryFlagPageSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  code: z.string().regex(/^[a-z]{2}$/),
  country: z.string().min(2).max(80),
  primaryKeyword: z.string().regex(/^[A-Za-z]+(?: [A-Za-z]+)+$/),
  secondaryKeywords: z.array(z.string().min(3).max(80)).min(3).max(12),
  wave: z.enum(["canary", "wave-2"]),
  status: z.enum(["draft", "reviewed", "published"]),
  metadata: metadataSchema,
  heroDek: z.string().min(120).max(700),
  practiceHeading: z.string().min(8).max(100),
  practiceIntro: z.array(z.string().min(80).max(700)).min(2).max(4),
  sections: z.array(sectionSchema).min(8).max(12),
  faqHeading: z.string().min(4).max(100),
  faqs: z.array(faqSchema).min(3).max(6),
  relatedHeading: z.string().min(4).max(100),
  relatedIntro: z.string().min(70).max(400),
  relatedSlugs: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).min(2).max(5),
  sourcesHeading: z.string().min(4).max(100),
  sourcesIntro: z.string().min(60).max(360),
  sources: z.array(sourceSchema).min(2).max(6),
  finalCta: z.object({
    heading: z.string().min(8).max(100),
    body: z.string().min(80).max(420),
  }).strict(),
  author: z.string().min(3).max(80),
  reviewer: z.string().min(3).max(80).nullable(),
  reviewedAt: z.string().date().nullable(),
}).strict();

export type CountryFlagPage = z.infer<typeof countryFlagPageSchema>;

export function defineCountryFlagPage(input: CountryFlagPage) {
  return countryFlagPageSchema.parse(input);
}

export function countryFlagEditorialGroups(page: CountryFlagPage) {
  return {
    hero: [page.metadata.h1, page.heroDek],
    practice: [page.practiceHeading, ...page.practiceIntro],
    learning: page.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...section.bullets,
    ]),
    faq: [page.faqHeading, ...page.faqs.flatMap((faq) => [faq.question, faq.answer])],
    related: [page.relatedHeading, page.relatedIntro],
    sources: [
      page.sourcesHeading,
      page.sourcesIntro,
      ...page.sources.flatMap((source) => [source.title, source.publisher]),
    ],
    final: [page.finalCta.heading, page.finalCta.body],
  } as const;
}

export function countryFlagEditorialText(page: CountryFlagPage) {
  return Object.values(countryFlagEditorialGroups(page)).flat().join("\n");
}

export function editorialWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function exactKeywordOccurrences(text: string, keyword: string) {
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(keyword).replace(/\\ /g, "\\s+")}(?![\\p{L}\\p{N}])`,
    "giu",
  );
  return text.match(pattern)?.length ?? 0;
}

export function keywordDensity(page: CountryFlagPage) {
  const text = countryFlagEditorialText(page);
  const totalWords = editorialWords(text).length;
  const keywordWords = editorialWords(page.primaryKeyword).length;
  const occurrences = exactKeywordOccurrences(text, page.primaryKeyword);
  return {
    totalWords,
    occurrences,
    keywordWords,
    density: totalWords === 0 ? 0 : (occurrences * keywordWords * 100) / totalWords,
  };
}
