import { defineCountryFlagPage } from "./schema";

const k = "Colombia flag";

export const colombiaFlagPage = defineCountryFlagPage({
  slug: "colombia", code: "co", country: "Colombia", primaryKeyword: k,
  secondaryKeywords: ["Colombian flag drawing", "yellow blue red flag", "Colombia flag proportions", "2 1 1 horizontal bands", "draw Colombia online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice and 2:1:1 Band Proportions`,
    description: `Draw the ${k} from memory and learn its double-height yellow, blue, and red 2:1:1 structure, official proportions, history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Colombia Flag Drawing Practice and Double-Yellow Guide",
    ogDescription: "Try a locked Colombian exercise, then study the half-height yellow field, blue-red quarters, Miranda origins, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k} is not an equal tricolour. Yellow fills the entire upper half, while blue and red divide the lower half into one quarter each, creating a 2:1:1 vertical rhythm. That dominant yellow field is the essential construction fact. Draw from memory first, then use the official geometry, shared Gran Colombian history, and comparison with Ecuador and Venezuela to correct a focused retry.`,
  practiceHeading: "Start the Colombian 2:1:1 Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing an answer. Divide the height into four units, give yellow the top two, blue the third, and red the fourth. Extend every field from hoist to fly.`,
    `The ${k} contains no emblem in the national model, so band weight and order carry the result. Compare the half-height yellow region first, then Retry Colombia after choosing one boundary or colour correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Test the Unequal Tricolour Rule", paragraphs: [
      `State the ${k} as “yellow half, blue quarter, red quarter” before drawing. Build without an external image and reveal only after all three fields reach the frame. Diagnose differences precisely. Three equal bands indicate proportion loss, red above blue indicates sequence failure, and a crest or stars indicate look-alike interference. Preserve correct regions on the fixed-country retry and change only the earliest failed decision. The dominant yellow area makes the flag recognizable at a distance, so correcting its boundary often matters more than polishing a small colour variation.`,
      `The ${k} exercise is easiest with four construction units rather than three colour names. Assigning two units to yellow prevents an automatic equal-third tricolour from taking over.`
    ], bullets: [] },
    { id: "structure", heading: "Yellow Half Above Blue and Red Quarters", paragraphs: [
      `The ${k} has three horizontal fields. Yellow occupies the upper half, blue the next quarter, and red the bottom quarter. The visible weights are 2:1:1. The ordinary national design includes no stars, coat of arms, text, border, or canton. Colombian government explanations commonly connect yellow with wealth and natural resources, blue with seas and rivers, and red with the sacrifice and courage associated with independence. Symbolism can support order, but the unequal geometric rule remains the most important drawing fact.`,
      `On the ${k}, blue and red match one another in height and together equal the yellow field. That pairwise relationship is faster to check than judging all three regions separately.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Format and Four Construction Units", paragraphs: [
      `The standard ${k} uses a 2:3 height-to-length ratio and the 2:1:1 internal distribution. Vexle uses its shared 300×180, or 3:5, frame while preserving those weights. Divide 180 by four: yellow occupies 90 pixels, blue 45, and red 45. The game model supports consistent interaction, replay, and comparison; it is not a manufacturing specification. Colombian law and responsible authorities should govern exact physical dimensions, colours, materials, and protocol.`,
      `Do not inset a narrower official rectangle into Vexle. Fill the complete canvas and protect the half-quarter-quarter geometry, which transfers across the normalized outer format.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Gold Over Two Equal Rivers", paragraphs: [
      `Use “double yellow, blue, red” as the direct memory cue for the ${k}. Count two-one-one down the hoist edge. A second image sees a broad golden sky over a blue water line and a red base, but treat it only as a positional device. To distinguish Ecuador, remember that Ecuador’s state and civil variants often feature the coat of arms, while Colombia’s national tricolour is plain. To distinguish Venezuela, remember its equal bands and arc of stars. Colombia alone keeps the top yellow double without an emblem.`,
      `A complete ${k} memory starts by locating the exact midpoint. The yellow-blue boundary sits there, while the blue-red boundary sits halfway through the lower half.`
    ], bullets: [] },
    { id: "steps", heading: "Draw the Half-Height Yellow Field First", paragraphs: [
      `Mark the ${k} canvas at y=90 and y=135. Fill from the top edge to y=90 yellow, from y=90 to y=135 blue, and the final 45 pixels red. Use full-width rectangles and keep both boundaries level. Compare blue and red heights before submission; if they match, their combined lower half will balance yellow automatically. Check all four corners and remove pale seams. Do not reserve space for an emblem or star group, because the plain Colombian model contains neither.`,
      `Finish the ${k} at thumbnail scale. Yellow should visibly dominate, while blue and red form two compact equal shelves beneath it rather than three balanced thirds.`
    ], bullets: ["Place the first boundary at the exact midpoint.", "Give blue and red matching 45-pixel heights.", "Keep the national tricolour plain and full width."] },
    { id: "mistakes", heading: "Common Colombian Flag Drawing Mistakes", paragraphs: [
      `The main ${k} error is dividing the height into equal thirds, which removes the defining double yellow. Other mistakes reverse blue and red, add Venezuela’s stars, or place Ecuador’s coat of arms in the centre. Players may also shrink yellow because its brightness makes it appear larger than measured. Avoid outlines, gradients, and narrow seams. Correct the 2:1:1 grid and plain variant first, because those choices affect large regions. Fine colour adjustment comes only after the midpoint and lower-quarter boundary are level.`,
      `If the ${k} comparison is close, compare blue and red at both side edges. A drifting line can make one quarter correct near the hoist but unequal at the fly.`
    ], bullets: [] },
    { id: "history", heading: "Miranda’s Tricolour and Gran Colombian Legacy", paragraphs: [
      `The yellow-blue-red family traces to the tricolour promoted by Venezuelan independence leader Francisco de Miranda in the early nineteenth century. It became associated with Gran Colombia, the state that included territories of today’s Colombia, Venezuela, Ecuador, and Panama. After that union dissolved, Colombia retained the shared palette while national constructions diverged. The current unequal-band ${k} was established in the nineteenth century, commonly linked to an 1861 decree under President Tomás Cipriano de Mosquera. Its plain field now distinguishes it from related flags with stars or arms.`,
      `For drawing practice, the ${k} history explains the look-alike family and makes the double yellow plus absence of emblem the decisive modern identification rule. That paired check is faster and more reliable than trying to remember three related national palettes in isolation.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Colombia Flag", paragraphs: [
      `Vexle compares a submitted ${k} with three weighted structured regions on the normalized 300×180 surface. Equalizing the bands moves both boundaries, reversing blue and red changes the lower half, and adding an emblem creates differences in the large yellow area. The percentage is visual-memory feedback, not certification of an official physical 2:3 flag. Review the reveal from the midpoint downward, identify the first divergent action, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The article explains private comparison output without collecting it as content data.`
    ], bullets: [] },
  ],
  faqHeading: "Colombia Flag Drawing Questions",
  faqs: [
    { question: "Are the three Colombian bands equal?", answer: `No. The ${k} uses 2:1:1 proportions. Yellow occupies the upper half, while blue and red each occupy one quarter of the height.` },
    { question: "Does Colombia’s flag contain stars or arms?", answer: `No. The ordinary ${k} is a plain yellow-blue-red tricolour. Venezuela adds stars to a related palette, and Ecuador commonly displays its coat of arms, but Colombia’s model has neither.` },
    { question: "Where are the Vexle boundaries?", answer: `For the ${k} on a 180-pixel canvas, place the yellow-blue boundary at y=90 and the blue-red boundary at y=135. The resulting heights are 90, 45, and 45 pixels.` },
  ],
  relatedHeading: "Compare Unequal and Equal Tricolours",
  relatedIntro: "Continue with Armenia for equal red-blue-orange fields, Ghana for equal red-yellow-green bands with a star, or Spain for another double-height central relationship.",
  relatedSlugs: ["armenia", "ghana", "spain"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "National construction, colour context, and tricolour history were checked against Colombian government material.",
  sources: [
    { title: "General information and national symbols", publisher: "Ministry of Foreign Affairs of Colombia", url: "https://www.cancilleria.gov.co/en/general-information", tier: "primary" },
    { title: "Colombia country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/colombia/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With a Double Yellow Field", body: `Draw the ${k} again as four units: two yellow, one blue, one red. Keep the lower quarters equal, remove every emblem, and reveal only after both lines are level.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
