import { defineCountryFlagPage } from "./schema";

export const greeceFlagPage = defineCountryFlagPage({
  slug: "greece",
  code: "gr",
  country: "Greece",
  primaryKeyword: "Greece flag",
  secondaryKeywords: [
    "Greek flag drawing",
    "blue and white flag",
    "nine stripe flag",
    "Greek flag proportions",
    "draw the Greek flag",
  ],
  wave: "canary",
  status: "published",
  metadata: {
    title: "Greece Flag Drawing Practice, Meaning and Proportions",
    description: "Draw the Greece flag from memory, learn its nine blue-and-white stripes, canton cross, official 2:3 proportions, history, and scoring tips.",
    h1: "Draw the Greece Flag From Memory",
    ogTitle: "Greece Flag Drawing Practice and Visual Guide",
    ogDescription: "Try a locked Greek flag exercise, then study the stripe rhythm, canton cross, official proportions, common mistakes, and memory techniques.",
  },
  heroDek: "The Greece flag looks orderly at first glance, yet its nine alternating bands and compact cross make spacing errors easy to notice. This page starts with a reference-free drawing round, then explains the structure with official evidence, practical measuring ideas, and a repeatable way to remember every large region without copying an answer image.",
  practiceHeading: "Start the Greece Flag Practice",
  practiceIntro: [
    "The exercise below is locked to one country. Read the prompt, reconstruct the Greece flag on the blank 300×180 Vexle canvas, and reveal the comparison only when you are ready. The correct design does not appear before submission, so the first attempt measures recall rather than tracing or visual matching.",
    "Use broad rectangles or fill for the main field before refining the corner. If the Greece flag feels uncertain, the structural hint can remind you about geometry without showing the placement of each colour. After scoring, Retry Greece opens the same country again, which makes a second attempt useful while the nine-band sequence is still fresh.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the Greece Flag Exercise Works",
      paragraphs: [
        "A productive round has three stages: retrieve, compare, and correct. First, draw the Greece flag without a reference and commit to the number of bands, the starting colour, and the size of the upper-hoist block. Next, reveal the model and inspect the result by region instead of treating the percentage as a verdict. Finally, retry immediately and change only the decisions that were wrong. This sequence separates memory gaps from tool mistakes. A misplaced cross suggests a proportion problem; a reversed stripe rhythm suggests a recall problem. Because the country cannot change during this mode, both attempts remain directly comparable.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "Greece Flag Colours and Structure",
      paragraphs: [
        "The Greece flag contains nine equal horizontal stripes: five blue and four white. Blue begins at the top, the colours alternate, and blue also finishes the bottom edge. A blue square canton occupies the upper hoist and spans the height of the first five stripes. Inside that square, a white upright cross reaches all four sides. The Presidency of the Hellenic Republic confirms this arrangement. For drawing, think of eleven logical regions even though only two colours are present: nine band positions, the canton field, and the cross. Painting these in a fixed order prevents the corner geometry from breaking the underlying stripe count.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Official Greece Flag Proportions Versus Vexle",
      paragraphs: [
        "The standard Greece flag is commonly constructed at a height-to-length ratio of 2:3. Divide the official height into nine equal stripe units; the canton then rises through five units and is square, so its width also equals five stripe units. Vexle currently scores on a normalized 300×180 canvas, whose height-to-length ratio is 3:5 rather than 2:3. The game therefore preserves the defining relationships inside its own frame instead of reproducing a variable physical flag size. On this canvas each stripe is 20 pixels high, the canton is 100 pixels square, and the cross arms are one stripe unit thick. Use those figures as learning coordinates, not manufacturing instructions.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "A Greece Flag Memory Strategy",
      paragraphs: [
        "Remember the Greece flag as a five-part sentence: blue first, nine bands, blue last, five-band canton, white cross. The repeated fives are especially helpful because the design has five blue stripes and a canton as tall as the first five bands. Before drawing, tap out nine beats and say the colours in alternation. Then picture a square covering the upper-left portion of beats one through five. This verbal scaffold is more reliable than trying to retain a photographic impression. It also gives you checkpoints: if the final band is white, or if the square ends after four or six bands, one of the remembered rules has been lost.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw the Nine Stripes and Canton in Order",
      paragraphs: [
        "Build the Greece flag from large repeated units. Fill the whole canvas white, then place blue horizontal rectangles in positions one, three, five, seven, and nine. Keeping white as the base reduces the number of shapes and makes equal gaps easier to judge. Add the blue canton over the upper-left five-stripe area. Finish with a white vertical bar and a white horizontal bar centered inside that square, each the same thickness as one stripe. Check that the horizontal crossbar aligns with the third stripe band and that the vertical bar does not lean. Small brush corrections should come last, after every major edge is aligned.",
      ],
      bullets: [
        "Mark nine equal rows before adding detail; unequal stripe heights distort the entire rhythm.",
        "Treat the canton as a true square tied to five stripe units, not as an arbitrary rectangle.",
        "Use two clean white bars for the cross and let both touch the canton edges.",
      ],
    },
    {
      id: "common-mistakes",
      heading: "Common Greek Flag Drawing Mistakes",
      paragraphs: [
        "The most frequent Greece flag error is drawing eight or ten stripes because alternating colours are counted as pairs. Count individual bands instead. Another mistake is starting with white, which reverses the full sequence even when every width is equal. The canton is often made too wide or too shallow; anchoring it to a five-by-five grid of stripe units fixes both dimensions at once. The cross can also become a small floating symbol, but the official structure requires its arms to meet the square's edges. Finally, do not add an emblem, text, or decorative border. The national design depends on disciplined geometry and two colours, so extra marks reduce structural accuracy.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "History and Meaning in Brief",
      paragraphs: [
        "The blue-and-white forms were established during the Greek struggle for independence in the early nineteenth century. The official presidential history explains that an early land flag used a white cross on a blue square field, while maritime flags more closely resembled the striped national form seen today. The merchant and naval versions were unified in 1828, and later regime changes added or removed royal devices without replacing the core visual language. Modern explanations often connect the cross with the Greek Orthodox tradition. Popular interpretations assign phrases or seas to the nine stripes, but those stories should be presented as interpretations rather than as the official geometric definition of the Greece flag.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores This Drawing",
      paragraphs: [
        "Vexle compares your submitted pixels with its structured Greece flag model on the normalized canvas. Large colour regions, stripe boundaries, canton coverage, and the cross position all affect the result. A neat drawing can still lose accuracy if it has the wrong number of bands, while a slightly rough edge may matter less than a displaced canton. The score is therefore a visual comparison for practice, not a legal certification of a manufactured flag. Read the regional differences, replay your own drawing sequence if available, and use the next attempt to correct one class of error at a time. No score is included in the country-page analytics event.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "Greece Flag Drawing Questions",
  faqs: [
    {
      question: "How many stripes should I draw?",
      answer: "The Greece flag has nine horizontal stripes of equal width. Five are blue and four are white, with blue at both the top and bottom. Count each band separately rather than counting blue-and-white pairs, and use the same stripe unit to size the canton and cross.",
    },
    {
      question: "How large is the blue square in the corner?",
      answer: "On the Greece flag, the blue canton is square and extends through the first five stripes. In Vexle's 300×180 normalized model, that becomes a 100×100 area because each of the nine equal bands is 20 pixels high. The official physical ratio remains a separate construction standard.",
    },
    {
      question: "Does the white cross float inside the canton?",
      answer: "No. The white cross on the Greece flag reaches the four edges of the blue canton. Its vertical and horizontal arms are centered, and each is one stripe unit thick in the construction used for this exercise. A small detached cross changes an important structural feature.",
    },
  ],
  relatedHeading: "Continue With Another Published Guide",
  relatedIntro: "After the canary review gate opens, compare this alternating-band design with a vertical tricolour or another strong geometric flag. Related links only appear when the destination has passed the same editorial and publication checks.",
  relatedSlugs: ["france", "germany", "italy"],
  sourcesHeading: "Sources and Editorial Review",
  sourcesIntro: "Structure and history were checked against the following institutional references.",
  sources: [
    {
      title: "Official national flag description and history",
      publisher: "Presidency of the Hellenic Republic",
      url: "https://www.presidency.gr/en/presidency/the-flag/",
      tier: "primary",
    },
    {
      title: "Greece country reference",
      publisher: "CIA World Factbook",
      url: "https://www.cia.gov/the-world-factbook/countries/greece/",
      tier: "secondary",
    },
  ],
  finalCta: {
    heading: "Retry the Greek Drawing While It Is Fresh",
    body: "Return to the locked exercise and draw the Greece flag again with nine counted bands, a five-stripe square canton, and an edge-to-edge white cross. A focused second round is the fastest way to turn the construction rules into visual memory.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-20",
});
