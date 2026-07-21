import { defineCountryFlagPage } from "./schema";

const k = "Monaco flag";

export const monacoFlagPage = defineCountryFlagPage({
  slug: "monaco", code: "mc", country: "Monaco", primaryKeyword: k,
  secondaryKeywords: ["Monegasque flag drawing", "red white bicolour", "Monaco flag proportions", "Monaco versus Indonesia flag", "draw Monaco online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, 4:5 Proportions and History`,
    description: `Draw the ${k} from memory and learn its equal red-white fields, official 4:5 proportions, Grimaldi history, Indonesia comparison, errors, and scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Monaco Flag Drawing Practice and 4:5 Bicolour Guide",
    ogDescription: "Try a locked Monegasque bicolour exercise, then study equal red-white halves, compact dimensions, Grimaldi colours, look-alikes, and scoring.",
  },
  heroDek: `The ${k} divides a compact rectangle into equal red and white horizontal halves. Internally it looks the same as Indonesia, so the official 4:5 outer ratio and Monegasque context become essential knowledge even though Vexle uses one normalized game frame. Draw the simple field first, then use the proportion comparison, Grimaldi history, and centre-line checks below to make the retry exact.`,
  practiceHeading: "Start the Monegasque Bicolour Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before an answer appears. Mark the horizontal midpoint, fill red across the entire upper half, and preserve white across the lower half. Complete both side edges before revealing.`,
    `The ${k} has only one boundary and no emblem, which makes small slopes and unequal coverage highly visible. Compare the midpoint first, then colour cleanliness, and Retry Monaco after choosing one controlled correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Make One Midline Carry the Recall Test", paragraphs: [
      `State the ${k} rules before drawing: red over white, two equal horizontal regions, no emblem, compact official form. Work from memory and reveal only after the frame is complete. Diagnose any mismatch by cause. A white upper region is reversal, an oversized red region is spacing, and a ragged centre is execution. Keep all correct choices unchanged in the retry and adjust only the first failed action. Because the internal pattern is extremely familiar, this discipline prevents recognition from substituting for measured construction. A second score is most useful when it follows a specific midpoint or edge correction.`,
      `The ${k} also tests whether you can hold country context apart from appearance. Indonesia shares the same two fields; the route and country code determine which official proportions and history this guide teaches.`
    ], bullets: [] },
    { id: "structure", heading: "Equal Red and White Horizontal Fields", paragraphs: [
      `The ${k} uses red on the upper half and white on the lower half. Both rectangles occupy equal area and extend from the hoist to the fly. The ordinary national design contains no crown, shield, lozenges, letters, stars, or external border. Monaco’s princely arms and state flag are much more elaborate, but they are separate from this plain civil and national bicolour. Red fills both top corners, white fills both bottom corners, and the sole internal boundary runs level through the exact centre.`,
      `On the ${k}, white is a deliberate field rather than transparency. Paint or preserve it cleanly, especially when the application background is warm or contains earlier brush marks.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 4:5 Proportions and Vexle Normalization", paragraphs: [
      `The official ${k} has a 4:5 height-to-length ratio, producing an unusually compact rectangle. Vexle uses its common 300×180, or 3:5, frame for all Draw models and saved comparisons. The game therefore normalizes the outside shape but preserves equal halves with the boundary at y=90. This distinction is central when comparing Monaco and Indonesia: Indonesia’s official ratio is 2:3, while their internal red-white division is the same. Use Monegasque official guidance for physical manufacture and protocol rather than treating the game canvas as a legal template.`,
      `Do not draw a smaller 4:5 ${k} with empty side margins inside Vexle. Fill the full practice surface and learn the official ratio as accompanying construction knowledge.`
    ], bullets: [] },
    { id: "memory", heading: "Remember a Compact Red Roof Over White", paragraphs: [
      `Use “compact red roof, white base” as a memory cue for the ${k}. Compact encodes the official 4:5 rectangle, red roof fixes the upper colour, and white base fixes the lower region. Draw one mental centre line before touching the canvas. To separate Poland, reverse the order explicitly: Poland is white over red. To separate Indonesia, keep the identical internal arrangement but attach “compact Monaco, longer Indonesia” to the official formats. The Vexle frame cannot display both outer ratios simultaneously, so the written distinction matters.`,
      `A complete ${k} memory includes absence: no Grimaldi lozenges or coat of arms. The simplicity is the intended national design rather than an unfinished version of the state flag.`
    ], bullets: [] },
    { id: "steps", heading: "Draw Two Rectangles From One Centre Guide", paragraphs: [
      `Place a guide at half the ${k} canvas height. On Vexle, y=90 divides the surface into two equal 90-pixel fields. Fill the complete upper rectangle red and keep the lower rectangle white. A rectangle tool minimizes drift; with a brush, work from the top edge down toward the guide and refine the boundary at the end. Inspect the centre line at both the hoist and fly, then check all four corners. Do not outline the fields or add a thin separator, because the colours meet directly.`,
      `Finish the ${k} by comparing true areas rather than brightness. Red may appear visually heavier, but the measured upper and lower heights must remain identical.`
    ], bullets: ["Mark the exact horizontal midpoint before painting.", "Give red and white equal 90-pixel heights on Vexle.", "Leave arms, lozenges, and borders out of the plain bicolour."] },
    { id: "mistakes", heading: "Common Monegasque Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} error is reversing the fields into Poland’s white-red order. Another is allowing the red half to expand because white is treated as leftover background. Players may add the princely coat of arms, crown, or red-and-white diamond pattern associated with the House of Grimaldi; those belong to other Monegasque symbols, not the plain national bicolour. Confusion with Indonesia is not resolved by adding detail—the internal design is genuinely the same. Use official aspect ratio and country context instead. Correct the midpoint and level boundary before adjusting shade.`,
      `If the ${k} comparison is close, inspect the fly end. A centre line that slopes by only a few pixels creates a long triangular mismatch even though both corners remain correct.`
    ], bullets: [] },
    { id: "history", heading: "Grimaldi Colours in a Modern Bicolour", paragraphs: [
      `Red and white are the heraldic colours of the House of Grimaldi, Monaco’s ruling dynasty. Earlier Monegasque banners and the state flag use the family’s red-and-white lozenge pattern and princely arms. The simple horizontal ${k} was adopted in the nineteenth century, commonly dated to 1881 under Prince Charles III, giving the national colours a design that could be reproduced without complex heraldry. Its resemblance to Indonesia later became a well-known flag comparison, but both states retained their designs. The different official aspect ratios provide the principal construction distinction.`,
      `For memory practice, the ${k} history explains why the plain bicolour and ornate state banner are both legitimate in different contexts. The Vexle prompt uses the simple national form.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Monaco Flag", paragraphs: [
      `Vexle compares the submitted ${k} with a structured red-over-white model on the shared 300×180 canvas. Reversal changes the whole image, a moved midpoint changes a full-width strip, and stray marks in the white field produce localized differences. The percentage is visual-memory feedback, not verification of an official 4:5 physical banner. Read the reveal along the centre line, use replay to find the first drift, and retry only after naming the correction.`,
      `Editorial analytics for the ${k} page exclude the drawing, score, result identifier, session, and player account. Country context and official proportions are explained without exposing private game output.`
    ], bullets: [] },
  ],
  faqHeading: "Monaco Flag Drawing Questions",
  faqs: [
    { question: "Is Monaco’s flag identical to Indonesia’s?", answer: `The internal red-over-white design is the same, but the official proportions differ. The ${k} uses 4:5, while Indonesia uses 2:3. Vexle normalizes both into its shared game frame and explains the distinction.` },
    { question: "Does Monaco’s coat of arms belong in the centre?", answer: `No. The plain ${k} contains only equal red and white fields. Monaco has a separate state flag bearing the princely arms, but that is not the model used in this national drawing exercise.` },
    { question: "Where should the colour boundary sit?", answer: `The boundary on the ${k} sits at exactly half the height. On Vexle’s 180-pixel canvas, place it at y=90 so red and white each occupy 90 pixels.` },
  ],
  relatedHeading: "Compare Nearly Identical Bicolours",
  relatedIntro: "Continue with Indonesia for the same internal design in a 2:3 official frame, Poland for reversed order, or Japan for a red disc rather than a full upper field.",
  relatedSlugs: ["indonesia", "poland", "japan"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "National and state flag distinctions, colours, and Monegasque context were checked against Monaco’s government portal.",
  sources: [
    { title: "Monegasque national symbols", publisher: "Government of Monaco", url: "https://en.gouv.mc/Government-Institutions/History-and-Heritage/Symbols", tier: "primary" },
    { title: "Monaco country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/monaco/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With One Exact Centre Line", body: `Draw the ${k} again from a measured midpoint. Fill red above, keep white below, remove every seam or symbol, and reveal only after both 90-pixel regions match.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
