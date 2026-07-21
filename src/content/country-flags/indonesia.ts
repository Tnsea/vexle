import { defineCountryFlagPage } from "./schema";

const k = "Indonesia flag";

export const indonesiaFlagPage = defineCountryFlagPage({
  slug: "indonesia", code: "id", country: "Indonesia", primaryKeyword: k,
  secondaryKeywords: ["Indonesian flag drawing", "red white bicolour", "Indonesia flag proportions", "Sang Saka Merah Putih", "Indonesia versus Monaco flag"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Red-White Proportions and History`,
    description: `Draw the ${k} from memory and learn its red-over-white 2:3 construction, Merah Putih history, Monaco comparison, common errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Indonesia Flag Drawing Practice and Merah Putih Guide",
    ogDescription: "Try a locked Indonesian bicolour exercise, then study equal red-white fields, 2:3 dimensions, Majapahit context, Monaco differences, and scoring.",
  },
  heroDek: `The ${k}, widely called Sang Merah Putih or the Red and White, divides the rectangle into equal horizontal halves: red above white. Its extreme simplicity makes one boundary carry the entire construction, while similarity to Monaco demands attention to the official outer ratio. Draw first, then use the legal definition, historical context, and direct comparison below to make the next attempt precise rather than merely familiar.`,
  practiceHeading: "Start the Indonesian Red-White Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas without an answer image. Mark the exact horizontal midpoint, fill the upper half red, preserve or paint the lower half white, and extend both regions to all four sides before revealing.`,
    `The ${k} contains no emblem and only one internal boundary, so a small vertical drift affects a full-width strip. Compare symmetry, edge coverage, and hue separately, then Retry Indonesia after naming one deliberate correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Use One Boundary as a Strict Recall Test", paragraphs: [
      `Before drawing the ${k}, state its four rules: horizontal bicolour, red above white, equal halves, no symbol. Work from that model without an external reference. After reveal, diagnose the result. White above red is an orientation reversal, a red field taller than half is a measurement error, and pale unfilled seams are execution errors. Because the country remains fixed, the retry can preserve the correct red-white order while moving only the centre line. This controlled adjustment gives the new percentage a clear meaning and trains exact construction instead of relying on the broad familiarity of two national colours.`,
      `The ${k} makes hesitation visible. Set the midpoint before selecting red so the bright top field does not expand simply because it is the only painted colour.`
    ], bullets: [] },
    { id: "structure", heading: "Red Above White in Equal Halves", paragraphs: [
      `Article 35 of Indonesia’s Constitution identifies the ${k} as Sang Merah Putih, and national law specifies two equal horizontal fields: red above white. Red touches both upper corners and the complete top edge; white touches both lower corners and the bottom edge. No Garuda, stars, crescent, map, text, border, or separator belongs on the ordinary national design. White is an intentional lower field rather than leftover canvas, so stray marks and page tint matter. The single boundary should run perfectly level across the full width.`,
      `On the ${k}, the two regions share equal area. There is no narrow white stripe or oversized red canton, and neither colour wraps around the other at the hoist or fly.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Ratio and the Vexle Frame", paragraphs: [
      `Indonesian Law Number 24 of 2009 sets the ${k} width at two thirds of its length, producing a 2:3 height-to-length ratio, with equal red and white halves. Vexle keeps its standard 300×180, or 3:5, scoring frame. The outside practice ratio is therefore wider, but the model preserves the defining centre line at y=90. The normalized game representation supports consistent interactions and results; it is not a government manufacturing template. Use Indonesian law and responsible authorities for physical dimensions, materials, exact colours, and display protocol.`,
      `Do not inset a narrower 2:3 ${k} inside the canvas. Fill the whole Vexle frame and judge the equal internal halves, which remain transferable across both outer formats.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Merah Above Putih", paragraphs: [
      `Use the Indonesian words merah for red and putih for white as the memory sequence for the ${k}: Merah Putih, top to bottom. Trace one horizontal line through the canvas centre and imagine red daylight above a white base. The image is a positional device, not an official interpretation of all colour meanings. The exact midpoint matters more than extra detail because there is nothing else in the design. To distinguish Poland, reverse the order consciously: Poland is white over red, while Indonesia is red over white.`,
      `To distinguish the ${k} from Monaco, retain the same internal bicolour but remember Indonesia’s legal 2:3 outer ratio. On Vexle’s normalized frame, the country code fixes which official construction the guide explains even though the practice rectangle is shared.`
    ], bullets: [] },
    { id: "steps", heading: "Draw the Red Upper Half From a Midline", paragraphs: [
      `Place a guide at exactly half the height of the ${k} canvas. On Vexle that is y=90. Fill the rectangle above the guide red and leave or paint the rectangle below white. Use a closed rectangular selection when available; a broad brush can work if strokes stop cleanly at the centre. Check the boundary at both vertical edges and remove pale gaps. Inspect the four corners: upper pair red, lower pair white. There is no reason to use a small detail tool, and adding an outline only reduces fidelity.`,
      `Finish the ${k} by comparing actual height rather than visual weight. Red may appear more dominant against the page, but both regions must occupy exactly half the canvas.`
    ], bullets: ["Mark the centre line before applying red.", "Give red and white identical areas.", "Keep the bicolour plain, level, and edge to edge."] },
    { id: "mistakes", heading: "Common Indonesian Flag Drawing Mistakes", paragraphs: [
      `The most disruptive ${k} error is reversing the colours into Poland’s white-over-red arrangement. Another is moving the centre line so red occupies two thirds or only a narrow strip. Players sometimes add Indonesia’s Garuda emblem or a star, but the national bicolour is plain. Similarity to Monaco can lead to overconfident identification; their internal colour layout matches, while official proportions differ. Avoid grey lower fields, transparent white, gradients, borders, and red brush spill below the midpoint. Correct the one large boundary before fine shade adjustment because it influences both regions simultaneously.`,
      `If the ${k} looks nearly perfect, inspect the boundary at the fly. A freehand line can begin at y=90 and drift enough to create unequal triangular areas by the far edge.`
    ], bullets: [] },
    { id: "history", heading: "Merah Putih, Independence, and Older Colour Traditions", paragraphs: [
      `Red and white have deep roots in the archipelago, including prominent use in banners associated with the Majapahit era and later regional traditions. Indonesian nationalists adopted the bicolour during the independence movement, and the ${k} was raised at the proclamation of independence on 17 August 1945. The original ceremonial banner became known as Bendera Pusaka, the heirloom flag. The Constitution names the national colours, while later law regulates construction and use. Historical continuity gives Merah Putih significance without requiring an emblem or colonial canton.`,
      `For drawing memory, the ${k} story is best reduced to a stable visual rule: an old red-white palette carried into the modern independence banner as two equal horizontal fields.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Indonesia Flag", paragraphs: [
      `Vexle compares a submitted ${k} with a structured two-region model on the normalized 300×180 surface. Reversal changes the entire canvas, moving the centre line changes a full-width strip, and an incomplete white base produces visible differences against the model. The percentage is a visual-memory signal, not legal confirmation of a physical 2:3 banner or colour standard. Examine the reveal at the midpoint, locate the first divergent stroke in replay, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and account. The page explains the private comparison without exporting the player’s drawing as content data.`
    ], bullets: [] },
  ],
  faqHeading: "Indonesia Flag Drawing Questions",
  faqs: [
    { question: "Which colour goes on top?", answer: `Red is the upper half of the ${k}, and white is the lower half. The two horizontal fields are equal, with the boundary at the exact midpoint.` },
    { question: "How is Indonesia different from Monaco?", answer: `The ${k} and Monaco share the same red-over-white equal bicolour. Their official outer proportions differ: Indonesia uses 2:3, while Monaco uses 4:5. Vexle discloses its shared normalized frame.` },
    { question: "Should the Garuda emblem be added?", answer: `No. The ordinary ${k} is a plain red-white bicolour. Garuda Pancasila is Indonesia’s national emblem, but it does not appear on this national flag model.` },
  ],
  relatedHeading: "Compare Red-and-White Bicolours",
  relatedIntro: "Continue with Monaco for the identical internal layout in a different official ratio, Poland for reversed colour order, or Japan for a central red disc on white.",
  relatedSlugs: ["monaco", "poland", "japan"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Constitutional identity, statutory dimensions, and independence context were checked against Indonesian government material.",
  sources: [
    { title: "The national flag", publisher: "Republic of Indonesia", url: "https://indonesia.go.id/profil/identitas-negara/bendera", tier: "primary" },
    { title: "Indonesia country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/indonesia/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry From the Exact Midpoint", body: `Draw the ${k} again with one level centre guide. Fill the complete upper half red, preserve a clean white lower half, and reveal only after all four corners confirm the order.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
