import { defineCountryFlagPage } from "./schema";

const k = "Thailand flag";

export const thailandFlagPage = defineCountryFlagPage({
  slug: "thailand", code: "th", country: "Thailand", primaryKeyword: k,
  secondaryKeywords: ["Thai flag drawing", "Thong Trairong", "Thailand flag proportions", "red white blue five stripes", "1 1 2 1 1 flag"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice and 1:1:2:1:1 Proportions`,
    description: `Draw the ${k} from memory and learn its red-white-blue-white-red 1:1:2:1:1 structure, official proportions, history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Thailand Flag Drawing Practice and Trairong Proportion Guide",
    ogDescription: "Try a locked Thai exercise, then study the double blue centre, symmetric five-band grid, 1917 adoption, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k}, called Thong Trairong, uses five horizontal bands in a mirrored red-white-blue-white-red sequence. The blue centre is twice the height of each surrounding stripe, creating a 1:1:2:1:1 rhythm that must be measured rather than guessed. Draw first, then use the symmetric construction, 1917 design history, and Costa Rica comparison below to plan an exact retry.`,
  practiceHeading: "Start the Thai Five-Band Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing an answer. Divide the height into six equal units and assign one red, one white, two blue, one white, and one red unit from top to bottom.`,
    `The ${k} is symmetric around its broad blue centre. Compare outer pairs together, then inspect whether blue received double height. Retry Thailand after identifying one geometry or colour decision to correct.`,
  ],
  sections: [
    { id: "exercise", heading: "Use Symmetry as the Recall Baseline", paragraphs: [
      `State the ${k} formula before drawing: R-W-B-B-W-R across six equal vertical units. The two blue units merge into one broad centre. Build without an external image and reveal after every stripe reaches both sides. Classify the mismatch: red-blue-white ordering is a sequence error, a one-unit blue centre is a proportion error, and unmatched outer reds are a symmetry error. Preserve all correct mirrored relationships in the retry and change the earliest failed action. This method turns five visible bands into a manageable construction and makes the next score evidence for a specific correction.`,
      `The ${k} is easier when read from the outside inward. Match the two red edges, then the white inner pair, then reserve the remaining double space for blue.`
    ], bullets: [] },
    { id: "structure", heading: "Red-White-Blue-White-Red in 1:1:2:1:1", paragraphs: [
      `The ${k} contains five horizontal bands arranged red, white, blue, white, and red. The central blue field is twice as tall as any single outer stripe, so the complete vertical weights are 1:1:2:1:1. The design is perfectly mirrored across its horizontal centre. No elephant, Garuda, crown, stars, text, border, or emblem appears on the national flag. Thai government explanations commonly associate the three colours with nation, religion, and monarchy, a trio reflected in the name Trairong, meaning tricolour. Construction, however, depends on six units rather than three equal bands.`,
      `On the ${k}, the two white stripes are narrow but substantial. They separate blue from red and must remain identical rather than becoming hairline outlines.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Format and Six Construction Units", paragraphs: [
      `The official ${k} uses a 2:3 height-to-length ratio. Vexle keeps its common 300×180, or 3:5, frame, while preserving the 1:1:2:1:1 internal weights. Divide 180 by six: each unit is 30 pixels, giving visible stripe heights of 30, 30, 60, 30, and 30 pixels. This normalized model supports consistent play and results but is not a government manufacturing specification. Thai law and responsible authorities should control official dimensions, colours, material, and protocol for a physical flag.`,
      `Do not inset a narrower 2:3 ${k} inside the game canvas. Fill the full frame and protect the six-unit rhythm, which carries the design across different display contexts.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Red Gates Around a Double-Blue Hall", paragraphs: [
      `Use “red gates, white doors, double-blue hall” as a memory image for the ${k}. It reads from the outside toward the centre and encodes both symmetry and the two-unit blue field. Before drawing, count one-one-two-one-one while moving down the hoist edge. To distinguish Costa Rica, attach the centre colour: Thailand centres blue and edges red; Costa Rica centres red and edges blue. Both use the same relative weights, so colour placement—not the number of stripes—is the decisive recall feature.`,
      `A complete ${k} memory also includes identical outer halves. If one red or white stripe changes height, the centre no longer sits on the reflection axis even if its total blue area looks correct.`
    ], bullets: [] },
    { id: "steps", heading: "Build the Design From Six Equal Units", paragraphs: [
      `Mark the ${k} canvas every 30 pixels down its 180-pixel height. Fill the first unit red, the second white, the next two blue, the fifth white, and the sixth red. Adjacent blue units should merge without a visible seam into a single 60-pixel centre. Use horizontal rectangles to maintain parallel lines and compare matched stripes as pairs. Check both top and bottom corners, then confirm that the centre boundary lies 60 pixels above and below the midpoint. Remove any outline between colours because the fields touch directly.`,
      `Finish the ${k} by folding it mentally along the horizontal centre. Corresponding red and white regions should align exactly, while blue maps onto itself.`
    ], bullets: ["Count six equal 30-pixel units before filling.", "Merge the middle two units into one blue field.", "Match the red and white stripes as mirrored pairs."] },
    { id: "mistakes", heading: "Common Thai Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} error is making all five stripes equal, which shrinks the defining blue centre. Another is using Costa Rica’s blue-white-red-white-blue arrangement or reversing the flag into blue-edged form. Some drawings add a white elephant from earlier Siamese flags or the Garuda emblem, but neither belongs on the present tricolour. Unequal red edges, hairline white borders, and a purple rather than deep blue centre also cause mismatches. Correct the 1:1:2:1:1 geometry and centre colour first, because those structural errors affect large continuous regions.`,
      `If the ${k} looks almost right, compare the top pair with the bottom pair. A freehand boundary can make symmetry drift even when each colour appears in the correct order.`
    ], bullets: [] },
    { id: "history", heading: "From the Elephant Flag to Trairong", paragraphs: [
      `Earlier Siamese flags prominently displayed a white elephant on a red field. In 1916 a striped red-white design replaced that complex emblem, and in 1917 the central red band was changed to blue under King Vajiravudh, producing the modern ${k}. Blue joined the existing red and white at a time when Thailand was aligning with Allied powers whose flags also used those colours. The new design was easier to display correctly in either wind direction and became known as Thong Trairong. Its history explains why an elephant is a legitimate older symbol but an error on the current national model.`,
      `For practice, the ${k} evolution offers a memorable edit: take symmetric red-white stripes and turn the doubled centre blue. That edit encodes both colour and proportion.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Thailand Flag", paragraphs: [
      `Vexle compares a submitted ${k} with five weighted structured regions on the normalized 300×180 surface. Making all stripes equal changes four boundaries, while using a red centre affects the largest individual field. Small symmetry drift changes paired horizontal strips. The percentage is visual-memory feedback, not certification of an official physical 2:3 flag or textile colour. Inspect the reveal from the outside inward, identify the first broken pair or unit, and retry after choosing one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The page explains private comparison results without collecting them as article data.`
    ], bullets: [] },
  ],
  faqHeading: "Thailand Flag Drawing Questions",
  faqs: [
    { question: "Are all five Thai stripes equal?", answer: `No. The ${k} uses 1:1:2:1:1 proportions. The central blue stripe is twice as tall as each red or white outer stripe.` },
    { question: "How is Thailand different from Costa Rica?", answer: `The ${k} has red outer edges and a double-height blue centre. Costa Rica has blue outer edges and a double-height red centre. Their five-band proportions are otherwise parallel.` },
    { question: "Does the white elephant appear on the current flag?", answer: `No. The modern ${k} is the plain red-white-blue-white-red Trairong. A white elephant appeared on earlier Siamese flags but was removed before the present design was adopted in 1917.` },
  ],
  relatedHeading: "Compare Weighted Five-Band Flags",
  relatedIntro: "Continue with Costa Rica for the colour-reversed structural cousin, Botswana for a narrow bordered black centre, or Mauritius for four equal vivid bands.",
  relatedSlugs: ["costa-rica", "botswana", "mauritius"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Design, colour meaning, and adoption history were checked against Thai government and comparative reference material.",
  sources: [
    { title: "The Thai national flag", publisher: "Public Relations Department, Government of Thailand", url: "https://thailand.prd.go.th/en/content/category/detail/id/8/iid/190855", tier: "primary" },
    { title: "Thailand country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/thailand/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With Six Equal Units", body: `Draw the ${k} again by counting 30-pixel units: one red, one white, two blue, one white, one red. Check the mirrored pairs before revealing the result.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
