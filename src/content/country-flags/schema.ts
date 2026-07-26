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

const DRAWING_SECTION_ID_PRIORITY = [
  "drawing-steps",
  "steps",
  "drawing",
  "drawing-order",
  "drawing-sequence",
  "drawing-method",
  "build-order",
  "construction",
  "layers",
  "stripes",
  "bands",
  "triangle",
  "borders",
  "frame",
  "top-edge",
  "fly-edge",
  "placement",
  "canton",
  "star",
  "stars",
  "fields",
  "official-description",
  "official-structure",
  "proportion",
  "proportions",
] as const;

function sentenceAfterFirst(value: string) {
  const firstSentence = value.match(/^.*?[.!?](?:\s+|$)/u);
  return firstSentence ? value.slice(firstSentence[0].length).trimStart() : "";
}

function replaceFirstSentence(value: string, replacement: string) {
  const remainder = sentenceAfterFirst(value);
  return remainder ? `${replacement} ${remainder}` : replacement;
}

function prependSentence(value: string, sentence: string) {
  return `${sentence} ${value}`;
}

function drawingIntentKeyword(keyword: string) {
  const subject = keyword.startsWith("The ")
    ? `the ${keyword.slice(4)}`
    : `the ${keyword}`;
  return `how to draw ${subject}`;
}

function titleCaseDrawingIntent(keyword: string) {
  return keyword
    .replace(/^how to draw /u, "How to Draw ")
    .replace(/ flag$/u, " Flag");
}

function alignToDrawingSearchIntent(page: CountryFlagPage): CountryFlagPage {
  if (/^how to draw /iu.test(page.primaryKeyword)) return page;

  const previousPrimaryKeyword = page.primaryKeyword;
  const primaryKeyword = drawingIntentKeyword(previousPrimaryKeyword);
  const titleKeyword = titleCaseDrawingIntent(primaryKeyword);
  const drawingSectionIndex =
    DRAWING_SECTION_ID_PRIORITY
      .map((id) => page.sections.findIndex((section) => section.id === id))
      .find((index) => index >= 0) ??
    page.sections.findIndex((section) =>
      /(draw|build|construct|paint|place|stripe|band|field|proportion|geometry)/iu.test(
        section.heading,
      )
    );
  const selectedSectionIndex = drawingSectionIndex >= 0 ? drawingSectionIndex : 0;
  const drawingSentence =
    `Follow these country-specific steps to practise ${primaryKeyword}.`;
  const heroSentence =
    `Learn ${primaryKeyword} from memory before revealing the reviewed reference.`;
  const practiceSentence =
    `Practise ${primaryKeyword} on Vexle's blank canvas with the reference hidden.`;
  const selectedFirstParagraph = page.sections[selectedSectionIndex]!.paragraphs[0]!;
  const [firstPracticeIntro, ...remainingPracticeIntro] = page.practiceIntro;
  const description =
    `Learn ${primaryKeyword} step by step, practise from memory, and review its colours, ` +
    "construction, history, common mistakes, and Vexle scoring.";
  const fallback = {
    hero: prependSentence(page.heroDek, heroSentence).length > 700,
    practice: prependSentence(firstPracticeIntro!, practiceSentence).length > 700,
    drawing: prependSentence(selectedFirstParagraph, drawingSentence).length > 900,
  };
  const buildAlignedPage = (): CountryFlagPage => ({
    ...page,
    primaryKeyword,
    secondaryKeywords: [
      previousPrimaryKeyword,
      ...page.secondaryKeywords.filter((keyword) => keyword !== previousPrimaryKeyword),
    ],
    metadata: {
      title: `${titleKeyword} – Step-by-Step Guide`,
      description,
      h1: titleKeyword,
      ogTitle: `${titleKeyword} – Drawing Practice`,
      ogDescription: description,
    },
    heroDek: fallback.hero
      ? replaceFirstSentence(page.heroDek, heroSentence)
      : prependSentence(page.heroDek, heroSentence),
    practiceIntro: [
      fallback.practice
        ? replaceFirstSentence(firstPracticeIntro!, practiceSentence)
        : prependSentence(firstPracticeIntro!, practiceSentence),
      ...remainingPracticeIntro,
    ],
    sections: page.sections.map((section, index) => {
      if (index !== selectedSectionIndex) return section;
      const [firstParagraph, ...remainingParagraphs] = section.paragraphs;
      return {
        ...section,
        heading: `${titleKeyword} Step by Step`,
        paragraphs: [
          fallback.drawing
            ? replaceFirstSentence(firstParagraph!, drawingSentence)
            : prependSentence(firstParagraph!, drawingSentence),
          ...remainingParagraphs,
        ],
      };
    }),
  });

  let alignedPage = buildAlignedPage();
  for (const field of ["hero", "practice", "drawing"] as const) {
    if (editorialWords(countryFlagEditorialText(alignedPage)).length <= 1500) break;
    fallback[field] = true;
    alignedPage = buildAlignedPage();
  }
  return alignedPage;
}

export function defineCountryFlagPage(input: CountryFlagPage) {
  const page = countryFlagPageSchema.parse(input);
  return countryFlagPageSchema.parse(alignToDrawingSearchIntent(page));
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

export function countryFlagProseText(page: CountryFlagPage) {
  return [
    page.heroDek,
    ...page.practiceIntro,
    ...page.sections.flatMap((section) => [...section.paragraphs, ...section.bullets]),
    ...page.faqs.map((faq) => faq.answer),
    page.relatedIntro,
    page.sourcesIntro,
    page.finalCta.body,
  ].join("\n");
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
