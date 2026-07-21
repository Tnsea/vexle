import { defineCountryFlagPage } from "./schema";

const k = "Costa Rica flag";

export const costaRicaFlagPage = defineCountryFlagPage({
  slug: "costa-rica", code: "cr", country: "Costa Rica", primaryKeyword: k,
  secondaryKeywords: ["Costa Rican flag drawing", "blue white red five stripes", "Costa Rica flag proportions", "civil flag Costa Rica", "1 1 2 1 1 flag"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice and 1:1:2:1:1 Proportions`,
    description: `Draw the ${k} from memory and learn its blue-white-red-white-blue 1:1:2:1:1 bands, civil form, official proportions, history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Costa Rica Flag Drawing Practice and Five-Band Guide",
    ogDescription: "Try a locked Costa Rican exercise, then study the double red centre, civil and state variants, six-unit construction, history, mistakes, and scoring.",
  },
  heroDek: `The ${k} uses a mirrored blue-white-red-white-blue sequence whose red centre is twice the height of each surrounding stripe. The civil form is plain, while the state version places the coat of arms toward the hoist, so choosing the correct model matters as much as the 1:1:2:1:1 geometry. Draw first, then use the construction and variant notes below to improve an exact retry.`,
  practiceHeading: "Start the Costa Rican Five-Band Practice",
  practiceIntro: [
    `Reconstruct the ${k} civil design on Vexle’s blank 300×180 canvas. Divide the height into six equal units and fill one blue, one white, two red, one white, and one blue unit from top to bottom before revealing.`,
    `The ${k} is symmetric around its broad red centre. Compare matched outer pairs, centre height, and the absence of an emblem, then Retry Costa Rica after choosing one correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Test Colour Placement and Variant Knowledge", paragraphs: [
      `State the ${k} civil formula before drawing: B-W-R-R-W-B across six equal units, with the two red units merging into one centre. Reveal after every field reaches both sides. If blue appears in the centre, Thailand has interfered; if all five bands are equal, the proportion rule was lost; if a coat of arms appears, the state version has replaced the plain civil model. Diagnose the first divergence and preserve correct relationships on the fixed-country retry. This creates an interpretable learning loop instead of a general red-white-blue guess.`,
      `The civil design becomes manageable when read from outside inward: blue edges, white inner borders, double red centre. This paired structure reduces five separate decisions to three mirrored ones.`
    ], bullets: [] },
    { id: "structure", heading: "Blue-White-Red-White-Blue in 1:1:2:1:1", paragraphs: [
      `The plain civil ${k} has five horizontal bands arranged blue, white, red, white, and blue. The central red band is twice the height of each single outer stripe, producing 1:1:2:1:1 proportions and exact horizontal symmetry. Costa Rica also has a state flag bearing the national coat of arms on a white oval within the red band toward the hoist. Vexle’s structured country model uses the plain civil form, so no shield, ships, stars, text, or white oval should be added.`,
      `On this five-band design, the two white stripes are full one-unit fields rather than outlines. They separate red from blue evenly and must match one another across the entire width.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 3:5 Frame and Six Construction Units", paragraphs: [
      `The ${k} uses a 3:5 height-to-length ratio, matching Vexle’s 300×180 game frame. Divide the height into six equal 30-pixel units. The visible stripe heights become 30 blue, 30 white, 60 red, 30 white, and 30 blue, with the midpoint inside the red field. This direct ratio match supports a faithful broad construction, but the game remains a learning model rather than a legal manufacturing document. Costa Rican law and competent authorities should govern exact colours, emblem artwork for the state version, materials, and protocol.`,
      `Because the frame already matches, do not inset or stretch the ${k}. Fill all 300×180 pixels and concentrate on the weighted bands and chosen civil variant.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Blue Shores Around a Red Heart", paragraphs: [
      `Use “blue shores, white air, red heart” as a memory cue for the ${k}. Blue appears at both outside edges, white sits just inside them, and the broad red centre becomes the heart. Count one-one-two-one-one while moving down the hoist. To distinguish Thailand, swap the key colour positions consciously: Costa Rica centres red and edges blue, while Thailand centres blue and edges red. Both share the same stripe weights, so the outer and central colours must be attached to the country name.`,
      `A complete memory also specifies “plain civil.” That prevents a correctly remembered coat of arms from being placed on the wrong variant during this exercise.`
    ], bullets: [] },
    { id: "steps", heading: "Construct the Plain Civil Flag From Six Units", paragraphs: [
      `Mark the ${k} canvas at 30-pixel intervals down its height. Fill the first unit blue, the second white, the next two red, the fifth white, and the last blue. Merge the two red units without a seam. Use horizontal rectangles and compare matching outer stripes as pairs. Check that the broad red field extends 30 pixels above and below the centre line. Do not reserve an oval or emblem space; the Vexle model is the uninterrupted civil flag. Remove outlines between colours and inspect both side edges for drift.`,
      `Finish the drawing by folding it mentally through the horizontal midpoint. Blue should meet blue, white should meet white, and the red centre should map onto itself.`
    ], bullets: ["Count six equal 30-pixel units before filling.", "Merge the middle two units into one red field.", "Keep the civil model free of the state coat of arms."] },
    { id: "mistakes", heading: "Common Costa Rican Flag Drawing Mistakes", paragraphs: [
      `The largest ${k} error is using Thailand’s red-white-blue-white-red arrangement. Another is making all five stripes equal and shrinking the defining red centre. Players who know official buildings or sports imagery may add the coat of arms, but Vexle’s plain civil model contains none. Conversely, if drawing a state flag elsewhere, centring the arms would also be wrong because it sits toward the hoist. Avoid hairline whites, unequal blue edges, borders, and a centre shifted above or below the midpoint. Correct structure and variant choice before fine colour adjustment.`,
      `If the ${k} looks close, compare the top blue-white pair with the bottom white-blue pair. Any height difference breaks the mirrored construction even when total colour area seems plausible.`
    ], bullets: [] },
    { id: "history", heading: "A Pacífica Fernández Design From 1848", paragraphs: [
      `The modern ${k} was created in 1848 during the administration of José María Castro Madriz. Pacífica Fernández Oreamuno, Costa Rica’s first lady, is credited with designing the red-white-blue arrangement, reportedly drawing inspiration from the French tricolour and the ideals associated with the 1848 revolutions. Costa Rica retained Central American blue and white while adding a broad red centre. The coat of arms was established alongside the state flag and has changed in detail over time, while the plain civil bands remain stable.`,
      `For memory practice, the ${k} history explains both the red addition and the existence of civil and state forms. The Vexle prompt deliberately chooses the simpler emblem-free variant.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Costa Rica Flag", paragraphs: [
      `Vexle compares a submitted ${k} with five weighted regions on the normalized 300×180 surface. A blue centre affects the largest field, equalizing all stripes moves four boundaries, and adding an emblem creates differences inside the red area. The percentage is visual-memory feedback, not certification of official fabric or a state coat-of-arms rendering. Inspect the reveal from the outside inward, identify the first broken pair or variant mistake, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The article explains the model without collecting private game output.`
    ], bullets: [] },
  ],
  faqHeading: "Costa Rica Flag Drawing Questions",
  faqs: [
    { question: "Are all five Costa Rican stripes equal?", answer: `No. The ${k} uses 1:1:2:1:1 proportions. The red centre is twice as tall as each blue or white outer stripe.` },
    { question: "Should the coat of arms appear?", answer: `The plain civil ${k} used by Vexle has no emblem. Costa Rica’s state flag adds the coat of arms toward the hoist within the red band, so the two official variants should not be mixed.` },
    { question: "How is Costa Rica different from Thailand?", answer: `The ${k} has blue outer bands and a double-height red centre. Thailand has red outer bands and a double-height blue centre. Their 1:1:2:1:1 geometry is otherwise parallel.` },
  ],
  relatedHeading: "Compare Symmetric Five-Band Systems",
  relatedIntro: "Continue with Thailand for the colour-reversed structural cousin, Botswana for a narrow black centre with white borders, or Mauritius for four equal stripes.",
  relatedSlugs: ["thailand", "botswana", "mauritius"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Civil and state variants, construction, and adoption history were checked against Costa Rican government material.",
  sources: [
    { title: "National symbols of Costa Rica", publisher: "Ministry of Public Education, Costa Rica", url: "https://www.mep.go.cr/educatico/simbolos-nacionales", tier: "primary" },
    { title: "Costa Rica country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/costa-rica/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With a Double-Red Centre", body: `Draw the ${k} again as six equal units: blue, white, red, red, white, blue. Keep the civil form plain and verify each mirrored pair before revealing.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
