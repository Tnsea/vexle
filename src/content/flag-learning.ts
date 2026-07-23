import { z } from "zod";

const learningSectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  heading: z.string().min(8).max(120),
  paragraphs: z.array(z.string().min(90).max(1_000)).min(1).max(3),
  bullets: z.array(z.string().min(25).max(260)).max(6).default([]),
}).strict();

const learningSourceSchema = z.object({
  title: z.string().min(4).max(180),
  publisher: z.string().min(2).max(120),
  url: z.string().url(),
}).strict();

export const flagLearningPageSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  primaryKeyword: z.string().regex(/^[A-Za-z]+(?:-[A-Za-z]+)*(?: [A-Za-z]+(?:-[A-Za-z]+)*)+$/),
  title: z.string().min(30).max(70),
  description: z.string().min(110).max(180),
  h1: z.string().min(20).max(100),
  eyebrow: z.string().min(8).max(80),
  dek: z.string().min(140).max(700),
  intro: z.array(z.string().min(90).max(800)).min(2).max(3),
  sections: z.array(learningSectionSchema).min(6).max(10),
  relatedFlagSlugs: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).min(4).max(12),
  sources: z.array(learningSourceSchema).min(2).max(6),
  finalHeading: z.string().min(12).max(120),
  finalBody: z.string().min(90).max(500),
  reviewedAt: z.string().date(),
}).strict();

export type FlagLearningPage = z.infer<typeof flagLearningPageSchema>;

function defineFlagLearningPage(page: FlagLearningPage) {
  return flagLearningPageSchema.parse(page);
}

export function flagLearningEditorialText(page: FlagLearningPage) {
  return [
    page.h1,
    page.dek,
    ...page.intro,
    ...page.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...section.bullets,
    ]),
    page.finalHeading,
    page.finalBody,
  ].join("\n");
}

export const flagLearningHub = defineFlagLearningPage({
  slug: "flag-learning",
  primaryKeyword: "flag learning",
  title: "Flag Learning Guides by Colour, Shape and Pattern | Vexle",
  description:
    "Use Vexle flag learning guides to compare colours, shapes, proportions, crosses, tricolours, and unusual national flags before drawing from memory.",
  h1: "Flag Learning by Colour, Shape and Pattern",
  eyebrow: "Vexle field guide",
  dek:
    "Flag learning becomes easier when a large collection is organised by visible decisions instead of alphabet alone. This field guide connects 110 reviewed country pages through colour families, construction patterns, proportions, and memory tests, then sends each observation back to a blank drawing canvas.",
  intro: [
    "A country list is useful when you already know the name you want, but flag learning often begins with a visual question: which red-white-blue design had vertical bands, which cross sat left of centre, or which national banner did not use an ordinary rectangle? The browse sections below answer those questions without pretending that one colour or shape carries the same meaning everywhere. Each link leads to a reviewed guide with sources, history, construction notes, common errors, and a locked practice round.",
    "Use the page as a decision map. Start with a colour family when your memory is mostly chromatic, choose a structure when you remember geometry, and open a deep comparison when several designs still compete. Effective flag learning is retrieval followed by diagnosis: describe the pattern, draw before revealing, compare the largest mismatch, and repeat one correction. The purpose is not to memorize isolated trivia but to build relationships that survive a new prompt.",
  ],
  sections: [
    {
      id: "colour-families",
      heading: "Browse Colour Families Without Treating Colour as Identity",
      paragraphs: [
        "Colour is a fast entry point for flag learning, but it is only a filter. Red occurs in a large share of national designs, while white may be a field, a stripe, a cross, a disc, or an emblem. Open a colour family to narrow the candidates, then inspect orientation, count, proportion, and symbol placement. France and the Netherlands share red, white, and blue but rotate the three-band system. Japan and Bangladesh both centre attention on a disc, yet the field, disc colour, and horizontal placement differ. A useful flag learning colour browse therefore creates questions rather than declaring a match.",
      ],
      bullets: [
        "Flag learning with red-heavy designs requires a second check for band order, field coverage, and emblems.",
        "Blue-heavy designs range from Nordic crosses to star fields, diagonals, and plain bands.",
        "Green often appears with yellow, white, red, or black, so geometry remains the deciding cue.",
      ],
    },
    {
      id: "shape-families",
      heading: "Move From Colour to Structural Families",
      paragraphs: [
        "Shape-based flag learning reduces many designs to a short construction sentence: three vertical bands, an offset cross, a hoist triangle, a centred disc, or a field carrying one emblem. That sentence gives the first drawing order. Large divisions belong on the canvas before stars, coats of arms, or fine outlines. Structural grouping also exposes high-value contrasts. A freestanding Swiss cross is centred and surrounded by red, while a Nordic cross reaches every edge and sits toward the hoist. The flag learning rule is to retrieve that geometry before relying on a remembered thumbnail.",
      ],
      bullets: [
        "Band families teach direction, order, equal spacing, and weighted central stripes.",
        "Cross families teach reach, offset, layering, bar thickness, and negative space.",
        "Triangles and diagonals teach vertices, direction of travel, borders, and field balance.",
      ],
    },
    {
      id: "proportion-checks",
      heading: "Treat Proportion as a Relationship, Not a Memorised Decimal",
      paragraphs: [
        "Official ratios matter, but browser flag learning works best when numbers become visible relationships. A 2:3 rectangle says the length is one and a half times the height; a 1:2 design is twice as long as it is high. Internal grids are often more memorable than the outer ratio. Sweden's cross can be understood through unequal hoist and fly fields, while Latvia's narrow white middle band matters more than recalling a bare fraction. In flag learning, Vexle uses one normalized drawing surface for comparison while country guides separate official construction from the practice model.",
      ],
      bullets: [],
    },
    {
      id: "comparison-method",
      heading: "Use Pairwise Comparisons Instead of Longer Lists",
      paragraphs: [
        "When two flags compete in memory, compare one discriminating feature at a time. Ireland and Côte d’Ivoire reverse the outer colours. Romania and Chad are separated mainly by the blue shade used in their official designs. Indonesia and Monaco share a red-over-white structure but differ in official proportions and state context. Pairwise flag learning works because the correction is compact: reverse the order, change orientation, move the disc, count the stars, or alter one boundary. A ten-country list rarely provides such a precise next action.",
      ],
      bullets: [],
    },
    {
      id: "history-and-meaning",
      heading: "Let Documented History Reinforce What Is Visible",
      paragraphs: [
        "History adds depth when it explains an observable design choice. Czechia's blue wedge distinguished the Czechoslovak flag from a white-red bicolour. Canada's maple leaf emerged from a public and parliamentary design process before adoption in 1965. Nepal's constitutional schedule explains why its silhouette cannot be reduced to an ordinary rectangle. Good flag learning uses those facts as retrieval anchors while keeping legends, disputed symbolism, and unofficial colour meanings separate from construction rules. Every country guide lists the sources used for its historical and legal claims.",
      ],
      bullets: [],
    },
    {
      id: "practice-loop",
      heading: "Turn Browsing Into a Short Retrieval Loop",
      paragraphs: [
        "Do not finish a flag learning session by merely recognizing the reference. Choose one guide, hide the answer, and name the field divisions aloud. Make a quick first attempt, reveal, and locate the earliest wrong decision. If the canvas orientation and largest fields were correct, preserve them. Change only the misplaced boundary, colour order, cross offset, disc scale, or symbol count that caused the main mismatch. One controlled retry produces stronger evidence than polishing an already revealed image because the second canvas still depends on retrieval.",
      ],
      bullets: [
        "Name the structure in one sentence before the first mark.",
        "Draw the largest regions and fixed alignments before decorative detail.",
        "Reveal once, diagnose one cause, and retry without changing successful decisions.",
      ],
    },
    {
      id: "progress-paths",
      heading: "Connect Editorial Study With Saved Practice",
      paragraphs: [
        "Vexle already extends flag learning beyond one daily score. Packs create themed sequences, Archive supports deliberate return visits, Recall focuses on delayed retrieval, Gallery keeps private drawings available for review, and Stats shows longer-term patterns for signed-in players. These surfaces do not replace the country guides; they give the guide's observation somewhere to be tested again. A reader can compare Nordic construction today, complete a cross-focused practice set, and later inspect whether alignment errors are shrinking instead of starting from an unrelated prompt each time.",
      ],
      bullets: [],
    },
  ],
  relatedFlagSlugs: [
    "france",
    "netherlands",
    "sweden",
    "switzerland",
    "czechia",
    "nepal",
    "japan",
    "bangladesh",
  ],
  sources: [
    {
      title: "The French flag",
      publisher: "Élysée Palace",
      url: "https://www.elysee.fr/en/french-presidency/the-french-flag",
    },
    {
      title: "The Nordic flags",
      publisher: "Nordic Co-operation",
      url: "https://www.norden.org/en/information/nordic-flags",
    },
  ],
  finalHeading: "Choose One Relationship and Test It",
  finalBody:
    "The strongest flag learning session ends on the canvas. Open a colour or shape group, choose one unfamiliar country, state its structure without looking, and draw it once. A flag learning result becomes useful when you keep the first canvas, correct one relationship, and use the reviewed guide to decide what returns on the second attempt.",
  reviewedAt: "2026-07-23",
});

export const tricolourFlagsPage = defineFlagLearningPage({
  slug: "tricolour-flags",
  primaryKeyword: "tricolour flags",
  title: "Tricolour Flags: Vertical vs Horizontal Memory Guide",
  description:
    "Compare vertical and horizontal tricolour flags, learn colour-order and proportion cues, avoid common country mix-ups, and practise each pattern in Vexle.",
  h1: "Tricolour Flags: Remember Vertical and Horizontal Designs",
  eyebrow: "Pattern comparison",
  dek:
    "Tricolour flags look simple because three broad colour regions dominate the design, yet direction, order, band weight, shade, and added emblems create many opportunities for substitution. This guide turns those variables into a repeatable memory method and links each comparison to a reviewed drawing exercise.",
  intro: [
    "The useful first question is not “which three colours?” but “how does the eye travel?” Vertical tricolour flags move from hoist to fly, so the left edge establishes the sequence. Horizontal tricolour flags move from top to bottom, so gravity-like language—top, middle, base—usually works better. Say the orientation before naming colours. That one-second habit prevents a familiar palette from rotating into the wrong national design.",
    "Next, decide whether all three regions are equal. Many tricolour flags use equal bands, but Spain, Costa Rica, Thailand, Laos, Latvia, and other striped designs make one or more regions wider. Emblems can also change the practical drawing order. The term describes a broad family, not a promise that every canvas consists of three identical rectangles.",
  ],
  sections: [
    {
      id: "vertical-system",
      heading: "Read Vertical Tricolours From the Hoist",
      paragraphs: [
        "France, Italy, Ireland, Belgium, Romania, Chad, Mali, Guinea, and Côte d’Ivoire provide a strong vertical comparison set. For vertical tricolour flags, begin at the hoist because that is the edge attached to the flagpole and the stable start of official descriptions. France runs blue-white-red; Italy runs green-white-red; Ireland runs green-white-orange; Belgium runs black-yellow-red. The sentence should preserve both order and direction: “hoist blue, white centre, red fly,” not merely “blue, white, red.”",
        "Mirrored pairs deserve their own cue. Ireland and Côte d’Ivoire both use green, white, and orange, but the order reverses. Mali and Guinea use the Pan-African trio in opposite directions. Vertical tricolour flags become easier when the memory phrase names the outer edges, since the white or yellow centre alone cannot distinguish a mirror image.",
      ],
      bullets: [],
    },
    {
      id: "horizontal-system",
      heading: "Read Horizontal Tricolours From Top to Bottom",
      paragraphs: [
        "Germany, the Netherlands, Russia, Hungary, Bulgaria, Estonia, Lithuania, Luxembourg, Sierra Leone, Gabon, Yemen, and many others build a top-to-bottom stack. Horizontal tricolour flags should be recited in that same direction. Germany is black-red-gold; the Netherlands is red-white-blue; Russia is white-blue-red. A physical phrase such as “dark roof, red middle, gold base” can be more durable than an unstructured list because it attaches each colour to a location.",
        "Similar palettes demand a precise final check. The Netherlands and Luxembourg share a red-white-blue order, but the lower blue differs and their official proportions are not identical. Russia begins with white, while the Netherlands begins with red. Horizontal tricolour flags reward attention to the first field because a wrong top band usually reveals the substituted country immediately.",
      ],
      bullets: [],
    },
    {
      id: "weighted-bands",
      heading: "Notice When the Centre Band Carries More Weight",
      paragraphs: [
        "Not every three-colour composition uses equal thirds. Spain gives the yellow centre twice the height of each red band. Colombia gives yellow half the flag and divides the lower half between blue and red. Costa Rica places a broad red band in a five-stripe system, while Thailand doubles the central blue stripe. These are related striped exercises rather than strict equal-band tricolour flags, and that distinction changes the first measurement. Mark the dominant region before filling colour.",
      ],
      bullets: [
        "Count boundaries before assuming three equal regions.",
        "Compare the centre band with one outer band, not with the whole flag.",
        "Place any emblem only after the weighted bands are stable.",
      ],
    },
    {
      id: "history-anchor",
      heading: "Use Historical Relationships Without Inventing Symbolism",
      paragraphs: [
        "Several tricolour flags belong to historical families, but family resemblance is not a universal meaning code. The French Tricolour became a powerful model during and after the Revolution. Pan-African red, yellow, and green combinations developed through different national histories and liberation contexts. Pan-Arab palettes join red, white, black, and often green in several arrangements. History is useful when it explains a documented relationship; it is not permission to assign one fixed meaning to every red or green band.",
      ],
      bullets: [],
    },
    {
      id: "memory-grid",
      heading: "Build a Two-Axis Memory Grid",
      paragraphs: [
        "Create two mental shelves: vertical tricolour flags on one side and horizontal designs on the other. Within each shelf, group mirrored palettes, shared first colours, and unusual proportions. The grid makes errors diagnosable. If you draw France horizontally, orientation failed before colour order. If you draw Ireland orange-white-green, the mirror rule failed. If you draw Spain as equal thirds, weighting failed. Each diagnosis gives the next attempt one clear correction instead of a vague instruction to remember better.",
      ],
      bullets: [],
    },
    {
      id: "drawing-order",
      heading: "Draw Boundaries Before Perfecting Shades",
      paragraphs: [
        "For equal tricolour flags, divide the canvas with two guide positions before filling anything. On a 300-pixel-wide vertical exercise, thirds fall near x=100 and x=200; on a 180-pixel-high horizontal exercise, they fall near y=60 and y=120. Official ratios and colours still come from each country's specification, but these normalized Vexle coordinates make the relationship visible. Correct orientation, order, and coverage before spending time on a close shade match.",
      ],
      bullets: [],
    },
    {
      id: "comparison-drills",
      heading: "Practise With Deliberate Comparison Pairs",
      paragraphs: [
        "A productive sequence alternates close and contrasting examples. Draw France, then the Netherlands to rotate the same broad palette. Draw Ireland, then Côte d’Ivoire to test reversal. Draw Romania, then Chad to focus on shade rather than layout. Draw Mali, then Guinea to reverse the Pan-African order. These pairs make tricolour flags a system of controlled differences, not 20 unrelated pictures. Reveal after every first attempt and preserve all relationships that were already correct.",
      ],
      bullets: [],
    },
  ],
  relatedFlagSlugs: [
    "france",
    "netherlands",
    "ireland",
    "cote-divoire",
    "romania",
    "chad",
    "mali",
    "guinea",
  ],
  sources: [
    {
      title: "The French flag",
      publisher: "Élysée Palace",
      url: "https://www.elysee.fr/en/french-presidency/the-french-flag",
    },
    {
      title: "The National Flag",
      publisher: "Department of the Taoiseach",
      url: "https://www.gov.ie/en/department-of-the-taoiseach/publications/the-national-flag/",
    },
  ],
  finalHeading: "Rotate, Reverse, Then Retry",
  finalBody:
    "Choose two tricolour flags that share a palette but change direction or order. Draw the first from a spoken hoist-to-fly or top-to-bottom sentence, reveal it, then draw the comparison without carrying over the first layout. The contrast is the lesson, and one immediate retry makes the corrected relationship retrievable.",
  reviewedAt: "2026-07-23",
});

export const nordicCrossFlagsPage = defineFlagLearningPage({
  slug: "nordic-cross-flags",
  primaryKeyword: "Nordic cross flags",
  title: "Nordic Cross Flags: Alignment, Colour and Memory Guide",
  description:
    "Compare Nordic cross flags from Denmark, Sweden, Norway, Finland, and Iceland, learn the offset geometry, and practise their colour layers from memory.",
  h1: "Nordic Cross Flags: A Visual Memory and Drawing Guide",
  eyebrow: "Cross-family comparison",
  dek:
    "Nordic cross flags share one unmistakable construction: an upright cross reaches every edge while its vertical bar sits toward the hoist. The family resemblance helps recall, but layered borders, palette order, official grids, and negative space still distinguish each national design.",
  intro: [
    "Start with the geometry that every member shares. Nordic cross flags are not centred like Switzerland's freestanding cross and are not confined to a canton like the cross on Greece. The horizontal arm runs across the full width, the vertical arm runs from top to bottom, and the left field is shorter than the right. If the cross drifts to the centre, the whole family loses its defining movement.",
    "After the offset is stable, read colour from outside inward. Denmark, Sweden, and Finland use a single cross colour on a field. Norway and Iceland layer a narrow inner cross over a wider contrasting cross. This field–outer–inner order creates a dependable drawing sequence and prevents the border from being added as an uneven afterthought.",
  ],
  sections: [
    {
      id: "family-geometry",
      heading: "Recognise the Shared Offset Geometry",
      paragraphs: [
        "The cross intersection sits left of the geometric centre because the vertical bar is closer to the hoist. Nordic cross flags therefore create a compact pair of fields on the left and longer fields on the fly side. The top and bottom arms share one thickness, and the vertical bar should not widen at the intersection. Imagine one continuous horizontal rectangle crossed by one continuous vertical rectangle; the overlap is structural, not a separate square pasted on top.",
      ],
      bullets: [],
    },
    {
      id: "single-layer",
      heading: "Learn the Three Single-Layer Designs",
      paragraphs: [
        "Denmark uses a white cross on red, Sweden a yellow cross on blue, and Finland a blue cross on white. These Nordic cross flags can be recalled as field first, cross second. Denmark's Dannebrog is historically central to the regional flag tradition, while later designs retained the offset form with new national palettes. On the canvas, fill the field completely, place the horizontal bar, and then add the vertical bar at the same thickness. Check the four corner fields rather than staring only at the cross.",
      ],
      bullets: [],
    },
    {
      id: "layered-crosses",
      heading: "Build Norway and Iceland From the Outside In",
      paragraphs: [
        "Norway places a blue inner cross inside a wider white cross on red. Iceland places a red inner cross inside a wider white cross on blue. For these layered Nordic cross flags, draw the field, add the broad white construction, and finish with the narrower coloured cross. The visible white border must remain even on both sides of every inner arm. Drawing the narrow cross first and outlining it later often produces lumpy corners and mismatched thickness.",
      ],
      bullets: [
        "Field first: red for Norway, blue for Iceland.",
        "Wide white cross second, with one continuous thickness.",
        "Narrow inner cross last: blue for Norway, red for Iceland.",
      ],
    },
    {
      id: "negative-space",
      heading: "Use the Four Field Blocks as a Measurement Tool",
      paragraphs: [
        "Negative space reveals alignment faster than the cross itself. In Nordic cross flags, the two hoist-side rectangles should look related in width, the fly-side rectangles should be clearly longer, and the upper and lower heights should balance around the horizontal bar. If the top-left and bottom-left blocks differ unexpectedly, either the horizontal arm is misplaced or one edge is rough. If the right blocks feel cramped, the vertical cross has moved too far toward the centre.",
      ],
      bullets: [],
    },
    {
      id: "official-grids",
      heading: "Translate Official Grids Into Visible Ratios",
      paragraphs: [
        "National specifications describe different grids, so Nordic cross flags are related rather than interchangeable templates. Sweden's official grid can be read as a 5:2:9 horizontal sequence and 4:2:4 vertically. Other countries set their own outer ratios and bar dimensions. Vexle uses one 300×180 practice frame, which means the country guide explains the authoritative construction separately from the normalized scoring model. Memorize “short-left, long-right, equal bar” before chasing every number.",
      ],
      bullets: [],
    },
    {
      id: "confusion-checks",
      heading: "Separate the Family From Other Cross Designs",
      paragraphs: [
        "Switzerland uses a centred white cross that stops inside a square red field. England's red cross is centred and reaches the edges. Greece places a white cross in a blue canton beside stripes. The United Kingdom layers upright and diagonal crosses across the whole field. Nordic cross flags are identified by the hoist offset, not merely by the existence of an upright cross. Say “edge-to-edge and left-shifted” before naming the palette.",
      ],
      bullets: [],
    },
    {
      id: "practice-sequence",
      heading: "Practise From Simple Layers to Close Comparisons",
      paragraphs: [
        "Begin with Sweden or Finland to learn a single clean offset. Add Denmark to change the palette without changing layer count. Then draw Norway and Iceland back to back, preserving the broad white cross while swapping field and inner-cross colours. This sequence makes Nordic cross flags progressively harder without introducing unrelated geometry. After reveal, inspect vertical offset, shared thickness, border evenness, and only then exact colour. Repeat the weakest relationship once while the comparison is fresh.",
      ],
      bullets: [],
    },
  ],
  relatedFlagSlugs: [
    "denmark",
    "sweden",
    "norway",
    "finland",
    "iceland",
    "switzerland",
    "greece",
    "united-kingdom",
  ],
  sources: [
    {
      title: "The Nordic flags",
      publisher: "Nordic Co-operation",
      url: "https://www.norden.org/en/information/nordic-flags",
    },
    {
      title: "Sweden brand marks and official flag proportions",
      publisher: "Swedish Institute",
      url: "https://sharingsweden.se/the-sweden-brand/brand-visual-identity/brand-marks",
    },
  ],
  finalHeading: "Draw the Offset Before Naming the Country",
  finalBody:
    "Pick one single-layer and one layered example. For both Nordic cross flags, place the left-shifted geometry before relying on colour. Reveal only after the four field blocks feel balanced, then compare border thickness and palette order. A second controlled attempt should preserve the offset while correcting one layer.",
  reviewedAt: "2026-07-23",
});

export const nonRectangularFlagsPage = defineFlagLearningPage({
  slug: "non-rectangular-flags",
  primaryKeyword: "non-rectangular flags",
  title: "Non-Rectangular Flags: Nepal, Squares and Shape Rules",
  description:
    "Learn why Nepal is unique among non-rectangular flags, how square Switzerland differs, and how outlines, proportions, and browser practice should be read.",
  h1: "Non-Rectangular Flags, Square Flags and Nepal's Unique Shape",
  eyebrow: "Shape and proportion",
  dek:
    "Searches for non-rectangular flags often mix three different questions: which national flag is not a quadrilateral, which flags are square, and which designs merely contain triangles or unusual internal geometry. Nepal answers the first question; Switzerland and Vatican City answer the second.",
  intro: [
    "Nepal is the only current national flag whose official outline is not a quadrilateral. Its joined double pennon creates two fly points, an inward notch, a straight hoist, and a continuous blue border around a crimson field. That makes it the central example in any accurate guide to non-rectangular flags. A rectangular screenshot with empty space around the pennons is only a display container, not part of the flag.",
    "Square national flags are unusual but still quadrilaterals. Switzerland's national flag is square, as is Vatican City's, while their maritime or practical variants may appear in other formats. A triangle printed inside Czechia, The Bahamas, or Jordan does not change the outer silhouette. Clear vocabulary prevents internal shapes, aspect ratios, and actual outlines from collapsing into one category.",
  ],
  sections: [
    {
      id: "nepal-outline",
      heading: "Read Nepal as One Joined Double Pennon",
      paragraphs: [
        "The Nepal flag is not two loose triangles. The upper and lower pennons share a continuous hoist and border, and the lower point extends farther. A white stylized moon occupies the upper section and a white sun the lower. For non-rectangular flags, the outside contour is the first construction rule because it decides which pixels belong to the design at all. Draw the silhouette and blue edging before attempting celestial detail.",
      ],
      bullets: [],
    },
    {
      id: "constitutional-method",
      heading: "Separate the Constitutional Construction From a Game Model",
      paragraphs: [
        "Schedule 1 of Nepal's Constitution gives a geometric construction using lines, arcs, intersections, and proportional operations. The official dimensions emerge from that method rather than from a conventional height-to-length ratio. Vexle adapts the Nepal flag to a shared 300×180 result frame and uses a valid mask so space outside the pennons remains excluded. That teaching model helps visual recall but cannot replace the constitutional diagram for formal manufacture.",
      ],
      bullets: [],
    },
    {
      id: "square-flags",
      heading: "Understand Why Square Flags Are a Different Category",
      paragraphs: [
        "A square has four straight sides and is therefore still a rectangle in the geometric sense, even though everyday flag discussions often contrast square formats with the more common oblong shape. Switzerland's red national flag carries a centred freestanding white cross. Vatican City's square flag uses yellow and white vertical fields with the papal arms. Neither belongs with non-rectangular flags if the term is being used precisely to describe an outline that is not a quadrilateral.",
      ],
      bullets: [],
    },
    {
      id: "internal-geometry",
      heading: "Do Not Confuse Interior Triangles With the Outer Shape",
      paragraphs: [
        "Czechia has a blue hoist wedge, The Bahamas a black triangle, Guyana nested arrowheads, and Seychelles radiating diagonal fields. All remain ordinary four-sided flags. Their internal geometry affects drawing order but not silhouette. This distinction matters when browsing non-rectangular flags because image search often groups any triangular motif with Nepal. Ask whether the fabric boundary changes shape or whether colour divisions merely create a triangle inside a rectangle.",
      ],
      bullets: [],
    },
    {
      id: "display-containers",
      heading: "Recognise the Empty Space Around Digital Previews",
      paragraphs: [
        "Web pages, score cards, and image files usually need rectangular boxes. A Nepal preview may therefore include transparent or neutral space around the double pennon so it can align with other thumbnails. That box is not a field colour and should not be filled during practice. Good interfaces for non-rectangular flags distinguish the valid silhouette from the storage canvas, especially when automated scoring would otherwise treat every outside pixel as part of the national design.",
      ],
      bullets: [
        "Treat transparency or page background outside Nepal's border as empty display space.",
        "Keep the upper and lower pennons connected along the hoist.",
        "Judge the silhouette before moon, sun, or fine ray detail.",
      ],
    },
    {
      id: "memory-cues",
      heading: "Use an Outline-First Memory Sentence",
      paragraphs: [
        "A compact Nepal cue is “joined crimson pennons, blue edge, moon above, sun below.” The order travels from outside to inside and from top to bottom. For square flags, use a different sentence that begins with format: “square red, centred free white cross” for Switzerland. Separating these cues keeps non-rectangular flags from becoming a vague bucket for anything that looks unusual. The silhouette should return before its emblems or meanings.",
      ],
      bullets: [],
    },
    {
      id: "practice-comparison",
      heading: "Compare Shape, Format and Interior Geometry",
      paragraphs: [
        "A useful three-round exercise starts with Nepal, moves to Switzerland, and ends with Czechia. Nepal tests an irregular outer boundary. Switzerland tests a square official format and centred negative space. Czechia returns to a conventional rectangle but introduces a strong triangular division. The sequence teaches why non-rectangular flags, square flags, and flags with triangles answer different visual questions. Reveal after each attempt and name the category error before correcting details.",
      ],
      bullets: [],
    },
  ],
  relatedFlagSlugs: [
    "nepal",
    "switzerland",
    "czechia",
    "the-bahamas",
    "guyana",
    "seychelles",
    "jordan",
    "timor-leste",
  ],
  sources: [
    {
      title: "Constitution of Nepal, Schedule 1",
      publisher: "Nepal Law Commission",
      url: "https://lawcommission.gov.np/content/13437/nepal-s-constitution/",
    },
    {
      title: "Swiss flag: origins, history and characteristics",
      publisher: "Federal Department of Foreign Affairs · Presence Switzerland",
      url: "https://www.aboutswitzerland.eda.admin.ch/en/swiss-flag",
    },
  ],
  finalHeading: "Test the Boundary Before the Symbol",
  finalBody:
    "Draw Nepal, Switzerland, and Czechia in sequence. The first should preserve a joined double-pennon silhouette, the second a square official format with a free cross, and the third a rectangular field with one internal wedge. This contrast makes non-rectangular flags a precise category instead of a label for every unusual design.",
  reviewedAt: "2026-07-23",
});

export const flagLearningArticles = Object.freeze([
  tricolourFlagsPage,
  nordicCrossFlagsPage,
  nonRectangularFlagsPage,
]);

export function findFlagLearningArticle(slug: string) {
  return flagLearningArticles.find((page) => page.slug === slug);
}
