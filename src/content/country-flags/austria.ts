import { defineCountryFlagPage } from "./schema";

const k = "Austria flag";

export const austriaFlagPage = defineCountryFlagPage({
  slug: "austria", code: "at", country: "Austria", primaryKeyword: k,
  secondaryKeywords: ["Austrian flag drawing", "red white red flag", "Austria flag proportions", "Austrian triband", "draw Austria online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its red-white-red horizontal bands, official construction, history, look-alikes, common errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Austrian Flag Drawing Practice and Red-White-Red Guide",
    ogDescription: "Try a locked Austrian triband exercise, then study equal rows, legal proportions, Babenberg history, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k} reduces national design to three horizontal fields: red, white, and red. Its symmetry is memorable, but that same simplicity exposes uneven boundaries, a narrowed centre, or confusion with red-white bicolours. Draw first, then use the construction and historical notes below to make the second attempt more deliberate.`,
  practiceHeading: "Start the Austrian Triband Exercise",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle's blank 300×180 canvas before any reference appears. Recall that the stripes run horizontally, that red frames the composition, and that the white centre occupies an equal third rather than acting as a thin divider.`,
    `The ${k} has no emblem in its ordinary civil form, so build with broad rectangles and straight boundaries. Reveal only after the three rows are fixed. Retry Austria then repeats the exact prompt, allowing a measured correction instead of a new country guess.`,
  ],
  sections: [
    { id: "exercise", heading: "Turn One Round Into a Controlled Test", paragraphs: [
      `Treat the ${k} as a sequence of decisions: choose horizontal orientation, split the height into thirds, and fill red-white-red from top to bottom. When the comparison appears, diagnose the first broken rule. A vertical drawing shows orientation interference; an oversized white band shows division error; red-white alone shows that the lower frame was forgotten. Keep correct choices unchanged in the retry. The repeated country makes the difference between attempts interpretable and trains exact retrieval rather than general familiarity with European colours.`,
      `Because the ${k} is symmetrical, inspect both outer regions together. If one red stripe is thicker, the middle row cannot be centred even when the total red area looks plausible. This paired check is faster than judging three areas independently.`
    ], bullets: [] },
    { id: "structure", heading: "Red, White, and Red as Equal Rows", paragraphs: [
      `The ${k} uses three equal horizontal bands, with red above, white in the centre, and red below. Austria's constitutional law describes the federal colours as red-white-red and defines the national flag through three equal-width horizontal stripes. The plain national form has no eagle, shield, crown, or lettering. A state service flag may include the federal coat of arms, but that is a different use. For the Vexle exercise, imagine a red frame separated by a full white corridor. The two red regions must match in height and hue.`,
      `White space is an active third of the ${k}, not leftover canvas. Its equal height provides the reflection axis between the red bands. Any coloured mark in the centre interrupts the design more visibly than it would on a detailed flag.`
    ], bullets: [] },
    { id: "ratio", heading: "Legal Construction and Vexle Normalization", paragraphs: [
      `Official Austrian rules establish equal horizontal fields for the ${k}; commonly displayed national flags use a 2:3 height-to-length ratio. Vexle retains a 300×180 practice frame, equivalent to 3:5, to keep controls and comparisons compatible across every country. The essential ratio inside that frame remains exact: each row is 60 pixels high, with boundaries at y=60 and y=120. This normalized model supports learning but is not a manufacturing specification or a substitute for Austrian protocol guidance.`,
      `When reviewing the ${k}, ignore the difference in outer aspect ratio and concentrate on transferable geometry. Equal thirds, full-width fields, and matching red regions remain correct at any reasonable display size.`
    ], bullets: [] },
    { id: "memory", heading: "Use Symmetry as the Memory Anchor", paragraphs: [
      `Remember the ${k} with “red snow red.” The phrase travels from the upper stripe through a bright centre and back to the same colour, making the reflection easy to rehearse. Add “three equal shelves” so the centre does not collapse into a narrow white line. Before touching the canvas, mark the two intended heights mentally and compare the distance from each boundary to its nearest outer edge. Equal distances create the visual balance that defines this triband.`,
      `Do not let Peru supply the template. Although red-white-red appears there too, the familiar Peruvian national arrangement is vertical. The ${k} stays horizontal, and the plain Austrian form has no central arms.`
    ], bullets: [] },
    { id: "steps", heading: "Build the Austrian Design From the Centre Out", paragraphs: [
      `Draw the ${k} by reserving a central white rectangle one third of the canvas height, then filling the top and bottom thirds red. Starting from the centre can strengthen symmetry because the white region becomes the measuring reference for both outer bands. Alternatively, place guide lines at 60 and 120 pixels and fill each row edge to edge. Keep the boundaries level, especially near the fly edge where a freehand line may drift. Remove isolated red pixels from the white region at the end.`,
      `A final ${k} check should find three identical heights, red at both horizontal edges, and uninterrupted white across the middle. Do not add the Austrian eagle unless a separate state-flag prompt explicitly calls for it.`
    ], bullets: ["Set two horizontal guides at equal one-third intervals.", "Match the top and bottom red fields before refining colour.", "Leave the entire middle third white and free of symbols."] },
    { id: "errors", heading: "Mistakes That Break the Austrian Symmetry", paragraphs: [
      `A common ${k} error is drawing two red fields separated by a white stripe that is too thin. Another is rotating the design into vertical panels, which resembles Peru's layout. Players sometimes add the federal eagle from official buildings or sports imagery, even though the ordinary national flag is plain. Reversing the palette to white-red-white also removes the characteristic red outer frame. Correct these structural mistakes before adjusting saturation because each changes a much larger portion of the canvas than a small colour variation.`,
      `Freehand boundaries can make the ${k} appear tilted despite correct colour order. Compare the y-position at the hoist and fly ends. If they differ, redraw the guide lines rather than trying to disguise the slope with more paint.`
    ], bullets: [] },
    { id: "history", heading: "Babenberg Colours and Austrian Continuity", paragraphs: [
      `Red-white-red has a long association with Austria and the medieval Babenberg dynasty. A popular legend links the pattern to Duke Leopold V's bloodstained tunic after battle, with a white band left beneath his belt, but historians treat that story as later tradition rather than a proven origin. The heraldic bindenschild is securely documented in the thirteenth century and became a durable Austrian symbol. The modern ${k} preserves those arms as a simple field design without requiring a shield outline.`,
      `That distinction helps visual memory: the ${k} carries heraldic colours directly as three bands, while a government service version may display the federal arms. Historical context should prevent extra decoration, not invite it.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Reads the Three Fields", paragraphs: [
      `Vexle compares a drawing against a structured ${k} model on the common 300×180 canvas. Each row covers one third of the image, so moving a boundary changes both the white centre and an adjoining red region. Rotation or a missing lower stripe affects even more area. The score is a consistent similarity measure for recall practice, not certification of official fabric, colour values, or ceremonial construction. Use the reveal to identify the first broad mismatch and correct that category on the retry.`,
      `Editorial analytics for the ${k} article do not include the bitmap, accuracy score, result ID, session, or account. Drawing comparison stays within the game pathway while the page supplies interpretive guidance.`
    ], bullets: [] },
  ],
  faqHeading: "Austria Flag Drawing Questions",
  faqs: [
    { question: "Are all three Austrian stripes the same height?", answer: `Yes. The ${k} uses three equal horizontal bands: red, white, and red. On Vexle's 180-pixel practice height, each region occupies 60 pixels.` },
    { question: "Should the Austrian eagle appear in the centre?", answer: `Not on the ordinary ${k} used for this exercise. Austria also has an official service version bearing the federal coat of arms, but the plain national form remains red-white-red.` },
    { question: "How can I separate Austria from Peru in memory?", answer: `The ${k} arranges red-white-red as horizontal rows. Peru's familiar red-white-red national design uses vertical panels, so orientation is the quickest distinction.` },
  ],
  relatedHeading: "Compare Simple European Band Systems",
  relatedIntro: "Use released exercises for two-band and three-band designs to practise orientation, symmetry, and exact division without relying on emblems.",
  relatedSlugs: ["poland", "germany", "netherlands"],
  sourcesHeading: "Legal and Reference Sources",
  sourcesIntro: "The federal colours, stripe construction, and country context were checked against Austrian public institutions and a comparative reference.",
  sources: [
    { title: "Symbols of the Republic", publisher: "Austrian Parliament", url: "https://www.parlament.gv.at/en/explore/symbols/", tier: "primary" },
    { title: "Austria country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/austria/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With a Mirrored Red Frame", body: `Draw the ${k} again as three equal shelves, keeping the white centre exactly as tall as either red edge. A focused retry will reveal whether horizontal orientation and symmetry now arrive before the first mark.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
