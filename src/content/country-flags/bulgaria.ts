import { defineCountryFlagPage } from "./schema";

const k = "Bulgaria flag";

export const bulgariaFlagPage = defineCountryFlagPage({
  slug: "bulgaria", code: "bg", country: "Bulgaria", primaryKeyword: k,
  secondaryKeywords: ["Bulgarian flag drawing", "white green red tricolour", "Bulgaria flag proportions", "horizontal tricolour", "draw Bulgaria online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its white-green-red horizontal order, legal proportions, history, common mistakes, look-alikes, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Bulgarian Flag Drawing Practice and Tricolour Guide",
    ogDescription: "Try a locked Bulgarian tricolour exercise, then study band order, official construction, historical context, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k} arranges white, green, and red as three equal horizontal fields. It contains no emblem in its ordinary form, so the full challenge sits in orientation, sequence, spacing, and edge control. Draw before revealing the model, then use the legal description and country-specific comparisons below to turn a vague sense of familiarity into a repeatable construction.`,
  practiceHeading: "Start the Bulgarian Tricolour Practice",
  practiceIntro: [
    `Rebuild the ${k} on a blank 300×180 Vexle canvas without an answer image. Set two level one-third guides, keep white at the top, place green through the middle, and finish with red along the lower edge. Submit only after every band reaches both sides.`,
    `Use the ${k} round to test one precise memory rather than general colour recognition. On reveal, decide whether any mismatch concerns order, equality, straightness, or hue. Retry Bulgaria with a single correction while the comparison remains easy to recall.`,
  ],
  sections: [
    { id: "exercise", heading: "Turn the Drawing Into a Controlled Recall Test", paragraphs: [
      `Before the first mark, state four rules for the ${k}: horizontal rows, white first, green second, red third, with all rows equal. Draw from those rules and reveal only after the rectangle is complete. Read the comparison top to bottom. White above red with a missing green centre is a retrieval failure; correct order with a sloping boundary is a control problem. Keeping these categories separate stops a single percentage from hiding what actually happened. The fixed-country retry is valuable because it holds palette and geometry constant. Preserve every successful choice, modify the earliest failed action, and use the next score as evidence for that targeted change.`,
      `The ${k} also tests inhibition because Hungary uses the same green, white, and red family in another order. Pause at the top edge and name “white” before choosing a tool. That brief action reduces automatic substitution.`
    ], bullets: [] },
    { id: "structure", heading: "White, Green, and Red in Equal Rows", paragraphs: [
      `Article 166 of Bulgaria’s Constitution defines the ${k} as a tricolour of white, green, and red placed horizontally from top to bottom. Each stripe has equal height in the familiar national construction. No lion, shield, crown, lettering, or decorative border appears on the plain national model. White is a complete upper field, not untouched workspace. Green stretches across the middle and separates white from red. Red owns the full lower edge and both bottom corners. These relations are more dependable than approximate colours sampled from a photograph, where fabric, lighting, and display profiles can alter appearance.`,
      `Think of the ${k} as three stacked shelves with identical capacity. If the central green shelf narrows, both neighbouring regions become wrong even when their outer edges look clean.`
    ], bullets: [] },
    { id: "ratio", heading: "Official Proportions and Vexle’s Shared Frame", paragraphs: [
      `Bulgarian flag law specifies the ${k} at a 3:5 height-to-length ratio, with the three colours arranged in equal horizontal fields. Vexle’s standard 300×180 canvas is also 3:5, so this particular country fits the outer practice frame directly. Each band occupies 60 pixels and the boundaries fall at y=60 and y=120. The close match is useful for visual learning, but the game model still is not a manufacturing document. Official legislation and competent Bulgarian authorities should govern exact colour standards, materials, sizes, and protocol for a physical state display.`,
      `On Vexle, the ${k} gains no benefit from adding margins to imitate a photographed flag. Fill the complete rectangle and protect the equal-third construction at every horizontal position.`
    ], bullets: [] },
    { id: "memory", heading: "Remember a White Sky, Green Land, Red Base", paragraphs: [
      `Use “white sky, green land, red base” as a positional cue for the ${k}. The imagined scene fixes the pale band above the vegetation-like centre and the warm colour below. It is a drawing mnemonic, not an official interpretation of national symbolism. Pair it with the initials W-G-R and tap three equal heights down the hoist edge. To separate Bulgaria from Hungary, compare starting colours: Bulgaria begins white, whereas Hungary begins red and places white in the middle. To separate it from Italy, remember that Bulgarian fields lie horizontally.`,
      `A good ${k} memory contains both sequence and orientation. Knowing only the palette leaves enough ambiguity to produce several European tricolours, so always rehearse the direction with the colour words.`
    ], bullets: [] },
    { id: "steps", heading: "Draw the Bulgarian Fields From the Top", paragraphs: [
      `Create the ${k} by marking one third and two thirds of the canvas height on both side edges. Connect matching points with level lines. Leave or paint the top rectangle white, fill the middle green, and fill the bottom red. Rectangular fills make the boundaries easier to keep parallel, but a broad brush can work if strokes run horizontally and stop cleanly at the guides. Inspect both ends of each line before submission; a small slope grows into a wedge across 300 pixels. Ensure there is no unpainted seam between white and green or between green and red.`,
      `Finish the ${k} by comparing the band heights rather than their apparent brightness. White can look larger than green even when measurements are identical, so trust the guides, not optical weight.`
    ], bullets: ["Set both one-third guides before applying colour.", "Read white, green, red from top to bottom.", "Leave the plain national tricolour free of emblems."] },
    { id: "mistakes", heading: "Common Bulgarian Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} error is using Hungary’s red-white-green order or putting green at the top. A second mistake rotates the design into vertical panels, sometimes under the influence of Italy. Some players add the golden lion from Bulgaria’s coat of arms, but the ordinary national tricolour is plain. Unequal fields create a subtler error: white becomes a narrow margin or red expands because the lower boundary was estimated after filling the first two stripes. Do not add shadows, outlines, gradients, text, or spaces between bands. Correct orientation and sequence before refining colour because those categorical mistakes change far more of the image.`,
      `If the ${k} comparison looks nearly right, inspect the green field at both edges. A tilted lower boundary can make one side correct and the other significantly oversized.`
    ], bullets: [] },
    { id: "history", heading: "National Revival Colours and Modern Use", paragraphs: [
      `The white-green-red tricolour became associated with Bulgarian national revival and liberation in the nineteenth century, drawing in part on wider Slavic tricolour traditions while replacing blue with green. After independence, the arrangement served Bulgaria through different constitutional eras. During the socialist period, a state emblem appeared near the hoist; the plain tricolour was restored after the political transition, and the 1991 Constitution fixes the present sequence. This history explains why an emblem seen on an older ${k} image should not be copied into the current model. It also shows why order, not a generic pan-Slavic palette, is central to identification.`,
      `Official explanations often connect the colours with peace, fertile land, and courage or sacrifice. Such meanings aid context, but the constitutional construction remains the reliable drawing rule.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Bulgarian Tricolour", paragraphs: [
      `Vexle compares a submission with a structured ${k} model on the standard 300×180 frame. Each band covers one third of the canvas, so reversing two colours affects broad regions. A boundary shifted several pixels changes a long horizontal strip, while a small hue variation usually produces a more localized difference. The result is a visual-memory signal, not official certification of fabric, legal dimensions, or colour reproduction. Examine the reveal in top-middle-bottom order, use replay to locate the first drift, and retry only after naming the correction.`,
      `Editorial analytics for the ${k} guide do not contain the bitmap, score, result identifier, session, or player account. The page explains the model without turning private drawing data into content telemetry.`
    ], bullets: [] },
  ],
  faqHeading: "Bulgaria Flag Drawing Questions",
  faqs: [
    { question: "What is the correct Bulgarian colour order?", answer: `The ${k} is white on top, green in the middle, and red on the bottom. The three horizontal fields are equal in height and extend across the entire rectangle.` },
    { question: "Does the Bulgarian lion belong on the flag?", answer: `The plain ${k} used by Vexle contains no coat of arms. Historical and institutional variants may show emblems, but the current ordinary national flag is the uninterrupted white-green-red tricolour.` },
    { question: "Does the official ratio match Vexle’s canvas?", answer: `Yes. The ${k} uses a 3:5 ratio, and Vexle’s 300×180 frame has the same relationship. Each equal stripe is 60 pixels high in the structured practice model.` },
  ],
  relatedHeading: "Compare Neighbouring Tricolour Rules",
  relatedIntro: "Continue with Hungary for a different order, Italy for a vertical green-white-red system, or Russia for a white-first tricolour with blue in the centre.",
  relatedSlugs: ["hungary", "italy", "russia"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "The constitutional order and flag construction were checked against Bulgarian government and international reference sources.",
  sources: [
    { title: "Bulgaria’s National Flag", publisher: "Council of Ministers of the Republic of Bulgaria", url: "https://www.government.bg/index.php/en/About-Bulgaria/NATIONAL-SYMBOLS/Bulgaria%E2%80%99s-National-Flag", tier: "primary" },
    { title: "Bulgaria country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/bulgaria/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry White, Green, Then Red", body: `Draw the ${k} again with two measured horizontal guides. Preserve a full white upper third, place green through the centre, and finish with an equal red base before revealing the model.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
