import { defineCountryFlagPage } from "./schema";

const k = "Lithuania flag";

export const lithuaniaFlagPage = defineCountryFlagPage({
  slug: "lithuania", code: "lt", country: "Lithuania", primaryKeyword: k,
  secondaryKeywords: ["Lithuanian flag drawing", "yellow green red flag", "Lithuania flag proportions", "Baltic tricolour", "draw Lithuania online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its yellow-green-red horizontal order, official 3:5 proportions, adoption history, common errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Lithuanian Flag Drawing Practice and Tricolour Guide",
    ogDescription: "Try a locked Lithuanian exercise, then study yellow-green-red bands, legal dimensions, independence history, memory cues, errors, and scoring.",
  },
  heroDek: `The ${k} stacks yellow, green, and red in three equal horizontal fields. Its warm palette is distinctive, yet players often remember the colours without their exact sequence or borrow green-first arrangements from other flags. Complete a hidden-reference drawing, then use the official construction, Baltic history, and practical correction sequence below to strengthen precise recall.`,
  practiceHeading: "Start the Lithuanian Tricolour Practice",
  practiceIntro: [
    `Draw the ${k} on Vexle’s blank 300×180 canvas before an answer appears. Mark equal horizontal thirds and fill yellow at the top, green in the centre, and red at the bottom. Let every field meet both vertical edges before submitting.`,
    `The ${k} contains no emblem in its everyday national form, so broad geometry carries the score. Reveal the model, inspect order and band height separately, then use Retry Lithuania to correct one specific decision rather than starting a different country.`,
  ],
  sections: [
    { id: "exercise", heading: "Make the First Round a Three-Rule Test", paragraphs: [
      `Reduce the ${k} to three predictions before drawing: the direction is horizontal, the sequence is yellow-green-red, and every band has equal height. Build from those rules with no external reference. When the reveal appears, distinguish a sequence error from a measurement error. Green at the top means the colour list was retrieved incorrectly; a compressed centre means the guides were placed incorrectly. Preserve all correct decisions in the retry and change only the earliest failure. This method makes the next result interpretable and turns visual comparison into a compact learning experiment rather than a series of unrelated guesses.`,
      `The ${k} is especially useful for rehearsing top colour. Its bright yellow upper edge is the fastest recognition cue, so establish it before the more familiar green-red pair can dominate the plan.`
    ], bullets: [] },
    { id: "structure", heading: "Yellow, Green, and Red as Equal Bands", paragraphs: [
      `Lithuanian law defines the ${k} as three equal horizontal bands: yellow above green above red. The plain national form does not add the mounted Vytis knight, a shield, stars, text, or decorative borders. Yellow fills both upper corners, red fills both lower corners, and green occupies the complete middle third. Government descriptions commonly connect yellow with sun and prosperity, green with forests and hope, and red with courage and blood shed for the country. Those meanings can support recall, but the legal sequence and equal construction are the reliable facts to reproduce.`,
      `Because yellow appears optically expansive, measure the ${k} bands rather than narrowing the top. Equal geometric thirds should remain equal even when one colour looks brighter on screen.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 3:5 Proportions and the Game Canvas", paragraphs: [
      `The Law on the National Flag sets the ${k} at a 3:5 height-to-length ratio and supplies official colour values. Vexle’s normalized 300×180 frame has the same 3:5 relationship, allowing the outer construction to align directly in this exercise. Each field is 60 pixels high, with boundaries at y=60 and y=120. The game still remains a practice representation rather than production approval: current Lithuanian statutes and official protocol should control fabric, exact colour reproduction, sizes, and regulated display. On the canvas, avoid adding a border or inset; the legal tricolour occupies the full rectangle.`,
      `This ratio match makes the ${k} a useful calibration exercise. If guides are accurate, both the overall frame and internal thirds reflect the familiar official geometry without additional normalization decisions.`
    ], bullets: [] },
    { id: "memory", heading: "Use a Sun-Forest-Earth Ladder", paragraphs: [
      `Remember the ${k} with the visual ladder “sun, forest, courage”: yellow above, green across the middle, red below. The first two elements also create a simple landscape, while the final warm band anchors the composition. Say Y-G-R once while moving downward along the hoist edge. To distinguish Lithuania from Ghana, recall that Ghana starts red and includes a black star; Lithuania starts yellow and remains plain. To distinguish it from Bolivia, note that Bolivia uses red-yellow-green. These pairwise contrasts prevent an unordered three-colour memory from becoming a confident but incorrect tricolour.`,
      `A complete ${k} mnemonic contains three equal stops. If you remember only “yellow over green,” deliberately add the red lower boundary before choosing a tool so the final field is not forgotten.`
    ], bullets: [] },
    { id: "steps", heading: "Build the Warm Tricolour With Level Guides", paragraphs: [
      `Construct the ${k} by marking thirds on both side edges and connecting them horizontally. Fill the upper rectangle yellow, the centre green, and the lower rectangle red. Rectangular fills give the cleanest result; with a brush, overlap strokes inside each region and refine the two guides last. Inspect the full width because a small difference in guide height can become a visible wedge. Ensure the green band is opaque and does not allow the white canvas to dilute it. At the end, compare all three areas and check that no emblem or line has been introduced.`,
      `For the ${k}, a white seam is especially distracting between yellow and green. Close each boundary completely before submission, but avoid painting over the neighbouring field to hide an inaccurate line.`
    ], bullets: ["Mark both one-third heights on the hoist and fly sides.", "Fill yellow, green, and red in top-to-bottom order.", "Keep the current national tricolour plain and edge to edge."] },
    { id: "mistakes", heading: "Common Lithuanian Flag Drawing Mistakes", paragraphs: [
      `The largest ${k} mistakes are reversing the sequence, starting with red, or rotating the stripes vertically. Ghana’s red-yellow-green order and central black star can interfere with memory, as can Bolivia’s similar ordering. Some players add the historic Vytis rider because it is an important Lithuanian state symbol, but that creates a different historical or presidential flag context rather than the plain national tricolour. Unequal bands often result when the bright yellow is made narrow by eye. Correct orientation, order, and equality first; only then judge whether screen-rendered shades sit close to official references.`,
      `Do not turn the ${k} green band into a thin separator. Each colour covers one third of the total area, and losing that balance changes both adjacent boundaries.`
    ], bullets: [] },
    { id: "history", heading: "Independence, Suppression, and Restoration", paragraphs: [
      `The yellow-green-red tricolour emerged as the national ${k} during Lithuania’s independence movement and was adopted in 1918. Earlier historic state symbolism centred on the Vytis, but a simple tricolour was chosen for a modern national banner. Soviet occupation replaced the independent flag in official use, while the colours retained their association with Lithuanian sovereignty. The tricolour returned publicly during the Sąjūdis period and was officially restored in 1988, before the re-establishment of independence in 1990. Later law fixed the present 3:5 format, replacing an earlier 1:2 convention. That timeline explains why older images may show different proportions without changing the three equal fields.`,
      `For practice, the history reinforces that the plain ${k} and the heraldic Vytis banner are related national symbols but visually separate designs.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Lithuania Flag", paragraphs: [
      `Vexle compares the submitted ${k} with a structured three-band target on the shared 300×180 frame. A reordered palette changes entire thirds, while a boundary shift alters a long horizontal strip. A slight hue deviation usually represents a smaller error than turning yellow and red upside down. The score is consistent visual-memory feedback, not legal confirmation of official colour tolerances or a manufactured flag. Read the overlay from the upper edge downward, locate the first divergent action in replay, and retry after naming one correction.`,
      `Editorial analytics for the ${k} page exclude the canvas, score, result identifier, session, and player account. The learning explanation does not turn private drawings into article telemetry.`
    ], bullets: [] },
  ],
  faqHeading: "Lithuania Flag Drawing Questions",
  faqs: [
    { question: "What is the Lithuanian colour order?", answer: `The ${k} places yellow at the top, green in the middle, and red at the bottom. Each stripe is horizontal, full width, and equal in height.` },
    { question: "Does the Vytis rider appear on the national tricolour?", answer: `No. The ordinary ${k} is plain yellow-green-red. The white mounted knight known as Vytis appears on Lithuania’s coat of arms and a separate historic state flag, not on this national tricolour model.` },
    { question: "Why does Vexle use three 60-pixel bands?", answer: `The official ${k} ratio is 3:5, matching Vexle’s 300×180 canvas. Dividing the 180-pixel height equally produces three 60-pixel fields and preserves the legal visual relationship.` },
  ],
  relatedHeading: "Compare Warm Tricolours and Baltic Designs",
  relatedIntro: "Continue with Latvia for unequal carmine-white-carmine bands, Estonia for blue-black-white, or Ghana for a reversed warm palette with a central star.",
  relatedSlugs: ["latvia", "estonia", "ghana"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Construction, legal ratio, and modern history were checked against Lithuanian public institutions and statutory material.",
  sources: [
    { title: "State and government symbols", publisher: "Government of the Republic of Lithuania", url: "https://lrv.lt/lt/naudinga-informacija/valstybes-ir-vyriausybes-simboliai/", tier: "primary" },
    { title: "Lithuania country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/lithuania/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With Yellow at the Top", body: `Draw the ${k} again using two measured guides. Preserve a full yellow upper third, a level green centre, and an equal red base, then reveal only after every edge is complete.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
