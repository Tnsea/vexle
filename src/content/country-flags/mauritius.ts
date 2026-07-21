import { defineCountryFlagPage } from "./schema";

const k = "Mauritius flag";

export const mauritiusFlagPage = defineCountryFlagPage({
  slug: "mauritius", code: "mu", country: "Mauritius", primaryKeyword: k,
  secondaryKeywords: ["Mauritian flag drawing", "four coloured stripes flag", "Mauritius flag proportions", "Les Quatre Bandes", "draw Mauritius online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Four Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its red-blue-yellow-green four-band order, official 2:3 proportions, independence history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Mauritius Flag Drawing Practice and Four-Band Guide",
    ogDescription: "Try a locked Mauritian exercise, then study four equal stripes, official dimensions, national meanings, memory cues, common mistakes, and scoring.",
  },
  heroDek: `The ${k}, often called Les Quatre Bandes, is the only national design built from four equal uninterrupted horizontal stripes. Red, blue, yellow, and green must appear in exact top-to-bottom order, giving the exercise one more boundary than a standard tricolour. Draw from memory first, then use the construction, independence context, and colour-by-colour checks below to plan a cleaner retry.`,
  practiceHeading: "Start the Mauritian Four-Band Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before an answer appears. Divide the height into four equal levels and fill red, blue, yellow, and green from top to bottom. Extend every region across the full width before revealing.`,
    `The ${k} contains no emblem, so all three boundaries remain exposed. Compare order, 45-pixel band heights, and edge coverage separately, then Retry Mauritius after identifying the first decision that needs correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Use Four Ordered Fields as a Recall Test", paragraphs: [
      `Before drawing the ${k}, say the sequence R-B-Y-G and predict three equally spaced boundaries. Build without viewing another image. When the target appears, diagnose each issue by category. Yellow above blue is a sequence failure, a thin green base is a spacing failure, and a sloping boundary is a control failure. Preserve correct regions during the fixed-country retry and change the earliest failed action. Four colours can encourage piecemeal guessing, but one measured grid keeps the attempt coherent. Improvement matters most when the next score follows a known correction rather than a completely repainted guess.`,
      `The ${k} begins warm, moves through blue and yellow, and ends green. Rehearsing all four before the first mark prevents the lower field from being forgotten after a familiar three-band rhythm.`
    ], bullets: [] },
    { id: "structure", heading: "Red, Blue, Yellow, and Green in Equal Rows", paragraphs: [
      `The ${k} uses four equal horizontal stripes: red at the top, then blue, yellow, and green at the bottom. Each field spans the full width and one quarter of the height. The ordinary national design has no dodo, coat of arms, stars, text, border, or separator. Government explanations associate red with the struggle for freedom, blue with the Indian Ocean, yellow with the light of independence, and green with agriculture and year-round vegetation. Those meanings create a useful ordered narrative, while the essential construction remains four plain equal rectangles.`,
      `On the ${k}, yellow may appear visually broader because it is bright. Keep it at one quarter rather than narrowing it by eye, and match the three boundary intervals numerically.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Proportions and a Four-Part Grid", paragraphs: [
      `The official ${k} uses a 2:3 height-to-length ratio. Vexle’s shared 300×180 surface is 3:5, so the outer frame is normalized for consistent play. The four-band rule transfers exactly: 180 divided by four gives four 45-pixel rows, with guides at y=45, y=90, and y=135. This model supports memory and comparison but does not replace Mauritian specifications for physical dimensions, exact colours, material, and protocol. The game deliberately fills its entire canvas rather than inserting a smaller 2:3 rectangle.`,
      `Because the ${k} has more horizontal divisions than most simple flags, a measured grid prevents accumulated error. Estimating each next stripe from remaining space often leaves green unusually thin.`
    ], bullets: [] },
    { id: "memory", heading: "Tell the Independence Story in Four Colours", paragraphs: [
      `Remember the ${k} with “struggle, ocean, new light, island growth.” The sequence maps official colour explanations onto red, blue, yellow, and green from top to bottom. Its story-like progression is more reliable than an unordered list of vivid colours. Tap four equal points down the hoist while repeating R-B-Y-G. Another cue is “red begins, green grounds,” fixing the outer fields while blue and yellow remain in the middle. No other current national flag uses the same four plain equal horizontal bands, so once order is stable the design is highly distinctive.`,
      `A complete ${k} memory includes three boundaries, not just four names. Visualize a ladder with four identical steps before choosing the first fill.`
    ], bullets: [] },
    { id: "steps", heading: "Draw Three Guides Before Four Fills", paragraphs: [
      `Mark quarter-height positions on both sides of the ${k} canvas and connect them horizontally. Fill red from the top edge to the first guide, blue to the midpoint, yellow to the third guide, and green to the bottom. Use opaque rectangles to avoid pale seams; with a brush, work parallel to the lines and refine each boundary after the broad fill. Check that the midpoint is exactly the boundary between blue and yellow. At thumbnail scale all four colours should carry equal area, and both top and bottom corners should match their assigned outer fields.`,
      `Finish the ${k} without an emblem or outline. Count the bands once more from the top, because swapping the two middle fields can look plausible until the ordered story is recalled.`
    ], bullets: ["Place guides at all three quarter divisions before colouring.", "Read red, blue, yellow, green from top to bottom.", "Keep each field 45 pixels high on Vexle’s canvas."] },
    { id: "mistakes", heading: "Common Mauritius Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} errors are swapping blue and yellow, stopping after three stripes, or dividing the height unevenly. Some players add a dodo, sugar cane, or the Mauritian coat of arms because those are recognizable national symbols; the flag itself remains plain. Other mistakes turn yellow into orange, blue into cyan, or green into a narrow baseline. Avoid outlines and white gaps between the four fields. Correct the quarter grid before fine hue adjustments because one misplaced guide changes two adjacent regions across the entire width.`,
      `If the ${k} comparison is close, check the middle at both edges. Three freehand boundaries can drift in different directions and create a subtle staircase rather than parallel rows.`
    ], bullets: [] },
    { id: "history", heading: "Four Bands for Independence", paragraphs: [
      `The ${k} was adopted for independence on 12 March 1968. The design is attributed to Gurudutt Moher, a Mauritian civil servant, and replaced British colonial ensign imagery with four strong fields that could represent the new state without a canton or badge. Its French nickname, Les Quatre Bandes, simply emphasizes the defining four stripes. Mauritius later adopted additional ensigns for governmental and maritime use, but the national flag remains the equal red-blue-yellow-green arrangement. This history explains why adding colonial symbols or the coat of arms changes the design rather than completing it.`,
      `For drawing practice, the ${k} independence story provides the exact colour sequence and reinforces why every band receives equal visual status.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores Four Colour Regions", paragraphs: [
      `Vexle compares a submitted ${k} with four structured regions on the normalized 300×180 canvas. Swapping middle colours affects half the image, losing a band reallocates several large areas, and moving one guide changes a full-width strip across two neighbours. The percentage is consistent visual-memory feedback, not legal approval of a physical 2:3 banner or official colour sample. Read the reveal from red to green, find the first divergent action, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The page explains the comparison without turning private output into content telemetry.`
    ], bullets: [] },
  ],
  faqHeading: "Mauritius Flag Drawing Questions",
  faqs: [
    { question: "What is the four-colour order?", answer: `The ${k} is red, blue, yellow, and green from top to bottom. All four horizontal fields are equal, so each occupies one quarter of the height.` },
    { question: "What does Les Quatre Bandes mean?", answer: `Les Quatre Bandes means “the four bands,” a common name for the ${k}. It describes the uninterrupted red, blue, yellow, and green stripes that define the national design.` },
    { question: "Where should the Vexle guides sit?", answer: `For the ${k} on a 180-pixel-high canvas, place guides at y=45, y=90, and y=135. That produces four equal 45-pixel fields.` },
  ],
  relatedHeading: "Continue With Multi-Band Construction",
  relatedIntro: "Compare Thailand and Costa Rica for five weighted bands, or Armenia for a three-band warm palette where orange replaces Mauritius’s yellow-green lower sequence.",
  relatedSlugs: ["thailand", "costa-rica", "armenia"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Design, colour meanings, and independence context were checked against Mauritius government and comparative reference material.",
  sources: [
    { title: "National Flag", publisher: "Government of Mauritius", url: "https://www.govmu.org/EN/Pages/National-Flag.aspx", tier: "primary" },
    { title: "Mauritius country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/mauritius/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With Four Equal Steps", body: `Draw the ${k} again from three quarter-height guides. Fill red, blue, yellow, and green in order, keep every row 45 pixels high, and reveal only after all boundaries are parallel.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
