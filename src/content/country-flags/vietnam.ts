import { defineStructuredFlagGuide } from "./belgium";

export const vietnamFlagPage = defineStructuredFlagGuide({
  slug: "vietnam",
  code: "vn",
  country: "Vietnam",
  keyword: "Vietnam flag",
  secondaryKeywords: ["Vietnamese flag drawing", "red flag yellow star", "Vietnam flag proportions", "draw Vietnam online", "Vietnam national symbols"],
  title: "Vietnam Flag Drawing Guide, Yellow Star and Red Field",
  description: "Draw the Vietnam flag from memory and learn its centred yellow star, red field, official two-to-three proportions, history, mistakes, and scoring tips.",
  ogTitle: "Vietnam Flag Drawing Practice and Visual Memory Guide",
  ogDescription: "Practise Vietnam's red field and five-pointed yellow star, then study construction, proportions, history, memory cues, and comparison feedback.",
  hero: "The {k} reduces a national design to one field and one demanding emblem. Its broad red surface makes the yellow star impossible to hide, so small errors in scale, rotation, or centring remain visible. Draw first, reveal second, and use the guide to turn that comparison into a precise retry.",
  practice: [
    "Begin the {k} exercise without opening a reference. Fill the complete frame red, reserve the exact centre, and place one upright five-pointed yellow star there. Commit to its size before reveal so the result records memory rather than tracing.",
    "Treat the {k} as a geometry problem with only two layers. The field must reach every edge, while the star needs five equal outer points and five consistent inner notches. A clean silhouette matters more than decorative texture or invented outlines.",
  ],
  sections: [
    { id: "recall", heading: "Recall One Field and One Star", a: "Break the {k} into three recoverable facts: red rectangle, yellow five-pointed star, and exact central placement. Say those facts before touching the canvas. After reveal, classify the first mismatch as colour, position, size, or star construction instead of treating the score as a general judgment.", b: "A useful {k} retry preserves everything that was already correct. If the field reached all four edges, leave it untouched and adjust only the emblem. If the star was centred but too small, keep its centre fixed and expand the same five-point geometry outward." },
    { id: "construction", heading: "Build the Red Field and Yellow Emblem", a: "Article 13 of Vietnam's Constitution describes the {k} as a rectangle with width equal to two thirds of its length, a red background, and a yellow five-pointed star in the middle. That legal description supplies the drawing order directly: field first, centre second, star last.", b: "On the normalized Vexle canvas, the {k} keeps the official two-to-three silhouette relationship because 180 by 300 is also three to five rather than two to three; the game frame is wider. The transferable construction is therefore central alignment and a single uninterrupted red field, not manufacturing dimensions." },
    { id: "star", heading: "Control Five Points and Inner Notches", a: "The star is the only boundary inside the {k}, which makes its regularity a strong recognition cue. Start with one point facing straight upward, distribute the other four evenly, and keep every outer tip the same distance from the centre. The inner valleys should form a smaller pentagon.", b: "Do not draw the {k} emblem as a rounded flower, a six-point star, or five disconnected triangles. A continuous five-point silhouette produces ten alternating corners. Check the bottom pair for symmetry because uneven lower points often make an otherwise centred star appear tilted." },
    { id: "placement", heading: "Find the True Centre Before Drawing", a: "Locate the midpoint of the {k} by imagining one vertical and one horizontal guide across the rectangle. Their crossing is the star centre, not the top tip. Mark that crossing mentally before placing the first point, then expand the emblem evenly around it.", b: "Bright yellow can make the {k} star feel larger or higher than its measured shape. Compare the empty red space on the left and right, then above and below. Similar opposing gaps are a better placement check than visual weight alone." },
    { id: "memory", heading: "Use a Short Red-Centre-Yellow Cue", a: "Use the phrase “red field, yellow centre, five rays” to retrieve the {k}. The order follows the drawing sequence and avoids adding meanings not needed for construction. Trace a small clockwise circle in the air to rehearse the five equally spaced outer points.", b: "Distinguish the {k} from China by counting before drawing. Vietnam has one large centred star; China has one large star and four smaller companions near the upper hoist. Distinguish it from Somalia through the field and emblem colours rather than star position." },
    { id: "history", heading: "Connect the Modern Design to 1945", a: "Vietnam's government presents the constitutional description of the {k}, while national history connects the red-and-yellow design with the Democratic Republic of Vietnam proclaimed in 1945. The flag later became the national banner of the reunified country, retaining its spare central composition.", b: "History helps recall the {k} without changing what belongs on the canvas. Use the documented continuity of the red field and central yellow star as the story. Do not add a coat of arms, lettering, border, or cluster of smaller stars." },
    { id: "mistakes", heading: "Correct Scale, Tilt, and Edge Gaps", a: "Frequent {k} errors include an undersized emblem, a star whose top point leans, unequal arms, and narrow unpainted strips along the border. Correct the large red region first because even a thin white edge affects many pixels across the drawing.", b: "Another {k} mistake is centring the star's bounding box while its irregular hand-drawn points pull the visual centre sideways. Recheck the geometric centre, then compare corresponding left-right points. Do not compensate for a crooked star by moving the whole emblem off centre." },
    { id: "scoring", heading: "Read Vexle Feedback by Visual Region", a: "Vexle compares the {k} submission with a versioned structured model on the shared 300×180 surface. The red field covers most pixels, while the star contributes emblem and boundary evidence. A correct palette cannot fully offset a displaced or malformed central shape.", b: "Use the revealed {k} model diagnostically. Inspect field coverage, emblem centre, outer radius, rotation, and point symmetry in that order. The percentage is memory feedback for this browser exercise, not approval for producing an official physical flag or colour specification." },
  ],
  faqs: [
    { question: "How many stars are on Vietnam's national flag?", answer: "The {k} contains one yellow five-pointed star centred on a red field. It does not include the four smaller stars seen on China's national design, and it has no border or text." },
    { question: "What are the official Vietnam flag proportions?", answer: "The Constitution describes the {k} with width equal to two thirds of its length, which is a 2:3 proportion. Vexle uses its standard 300×180 comparison frame and emphasizes the transferable centre and emblem relationships." },
    { question: "How should I centre the yellow star?", answer: "For the {k}, find the intersection of the rectangle's horizontal and vertical midlines and use it as the star centre. Expand five equal points around that mark with one point facing upward." },
  ],
  relatedSlugs: ["china", "somalia", "morocco"],
  relatedIntro: "Compare other published guides that use stars on strong fields, paying attention to emblem count, placement, colour contrast, and the difference between centred and hoist-weighted compositions.",
  sourcesIntro: "Construction and proportions were checked against Vietnam's government publication of Article 13 and an independent institutional country reference.",
  sources: [
    { title: "National flag, emblem, anthem and declaration", publisher: "Government of Vietnam", url: "https://chinhphu.vn/quoc-ky-quoc-huy-quoc-ca-tuyen-ngon-68378", tier: "primary" },
    { title: "Vietnam country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/vietnam/", tier: "secondary" },
  ],
  finalHeading: "Retry Vietnam With One Centred Decision",
  finalBody: "Return to the canvas and rebuild the {k} from the outside inward: complete red field, measured centre, then one upright yellow star. Compare only those relationships after submitting.",
  reviewedAt: "2026-07-22",
});
