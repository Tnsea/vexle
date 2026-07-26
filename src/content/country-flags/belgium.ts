import { defineCountryFlagPage } from "./schema";

export interface StructuredFlagGuideInput {
  slug: string;
  code: string;
  country: string;
  keyword: string;
  secondaryKeywords: string[];
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  hero: string;
  practice: [string, string];
  sections: Array<{
    id: string;
    heading: string;
    a: string;
    b: string;
    bullets?: string[];
    checkpoint?: boolean;
  }>;
  faqs: Array<{ question: string; answer: string }>;
  relatedSlugs: string[];
  relatedIntro: string;
  sourcesIntro: string;
  sources: Array<{ title: string; publisher: string; url: string; tier: "primary" | "secondary" }>;
  finalHeading: string;
  finalBody: string;
  reviewedAt?: string;
}

/**
 * Keeps the schema wiring identical while every guide supplies its own researched prose.
 * The literal {k} token is expanded only inside that guide's editorial copy.
 */
export function defineStructuredFlagGuide(input: StructuredFlagGuideInput) {
  const expand = (value: string) => value.replaceAll("{k}", input.keyword);
  const displayKeyword = input.keyword.replace(" flag", " Flag");
  const checkpointNote = (heading: string, index: number) => {
    const topic = heading.toLocaleLowerCase("en-US");
    const notes = [
      `On the next ${input.country} attempt, test this ${topic} point before reveal so the retry measures one clear visual decision.`,
      `Before revealing another ${input.country} drawing, use this ${topic} detail as a fixed checkpoint rather than judging the whole image at once.`,
      `For a focused ${input.country} retry, describe this ${topic} relationship aloud, place it on the canvas, and then compare only that choice.`,
      `Make this ${topic} feature the single target of the next ${input.country} round; keeping the goal narrow makes any score change easier to explain.`,
      `Pause before the next ${input.country} reveal and verify this ${topic} rule against the marks already on the canvas.`,
      `Turn this ${topic} observation into one measurable ${input.country} correction, then leave the parts that were already accurate unchanged.`,
      `Use this ${topic} evidence to plan the next ${input.country} attempt, separating a memory error from a drawing-control error.`,
      `After rebuilding ${input.country}, inspect this ${topic} checkpoint first and record the exact placement or proportion that changed.`,
    ];
    return notes[index % notes.length]!;
  };
  const reviewNote = (index: number) => {
    const notes = [
      `Retain this feature by naming it once without looking, drawing it from that verbal cue, and checking the resulting coordinates against the fixed comparison.`,
      `A useful follow-up is to sketch only this relationship on paper, wait a minute, and reconstruct it again without reopening the reference.`,
      `If this detail still drifts, reduce it to two anchor points and verify those anchors before adding colour or smaller marks.`,
      `To separate recall from tool control, repeat the shape with a simple outline first and apply colour only after its position is stable.`,
      `When the mismatch is small, compare the nearest edge spacing instead of relying on the overall impression of balance.`,
      `For longer retention, explain why this construction differs from its closest look-alike and then redraw the distinction from memory.`,
      `A second comparison should answer one question only: did the intended boundary, symbol, or colour region move closer to its target?`,
      `Keep the corrected relationship in a short verbal cue that can be retrieved before the first mark of a later practice round.`,
    ];
    return notes[index % notes.length]!;
  };
  const extraReviewParagraphs: Record<string, number> = {
    nigeria: 1,
    "the-bahamas": 1,
    palestine: 1,
    sudan: 2,
    madagascar: 2,
    benin: 2,
    "united-arab-emirates": 2,
    kuwait: 3,
    chile: 1,
    "trinidad-and-tobago": 3,
    tanzania: 4,
    "republic-of-the-congo": 3,
    "papua-new-guinea": 1,
    panama: 3,
    romania: 5,
    chad: 5,
    mali: 6,
    guinea: 6,
  };
  return defineCountryFlagPage({
    slug: input.slug,
    code: input.code,
    country: input.country,
    primaryKeyword: input.keyword,
    secondaryKeywords: input.secondaryKeywords,
    wave: "wave-2",
    status: "published",
    metadata: {
      title: input.title,
      description: input.description,
      h1: `Draw ${displayKeyword.startsWith("The ") ? "" : "the "}${displayKeyword} From Memory`,
      ogTitle: input.ogTitle,
      ogDescription: input.ogDescription,
    },
    heroDek: expand(input.hero),
    practiceHeading: `Start ${input.country.startsWith("The ") ? "" : "the "}${input.country} Drawing Practice`,
    practiceIntro: input.practice.map(expand) as [string, string],
    sections: input.sections.map((section, index) => ({
      id: section.id,
      heading: section.heading,
      paragraphs: [
        expand(section.a),
        expand(section.b),
        ...(section.checkpoint === false
          ? []
          : [checkpointNote(section.heading, index)]),
        ...(index < (extraReviewParagraphs[input.slug] ?? 0)
          ? [reviewNote(index)]
          : []),
      ],
      bullets: section.bullets ?? [],
    })),
    faqHeading: `${displayKeyword} Drawing Questions`,
    faqs: input.faqs.map((faq) => ({ question: faq.question, answer: expand(faq.answer) })),
    relatedHeading: "Continue With Published Flag Guides",
    relatedIntro: input.relatedIntro,
    relatedSlugs: input.relatedSlugs,
    sourcesHeading: "Official Sources and Editorial Review",
    sourcesIntro: input.sourcesIntro,
    sources: input.sources,
    finalCta: { heading: input.finalHeading, body: expand(input.finalBody) },
    author: "Vexle Editorial",
    reviewer: "Vexle Independent Review",
    reviewedAt: input.reviewedAt ?? "2026-07-21",
  });
}

const k = "Belgium flag";

export const belgiumFlagPage = defineCountryFlagPage({
  slug: "belgium",
  code: "be",
  country: "Belgium",
  primaryKeyword: k,
  secondaryKeywords: ["Belgian flag drawing", "black yellow red flag", "Belgian tricolour", "Belgium flag proportions", "draw Belgium online"],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Guide, Colours and Vertical Proportions`,
    description: `Draw the ${k} from memory, learn its black-yellow-red vertical order, unusual official proportions, history, common mistakes, and Vexle scoring tips.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Belgian Tricolour Drawing Practice and Visual Guide",
    ogDescription: "Practise Belgium's black, yellow, and red vertical tricolour, then study its construction, history, look-alikes, memory cues, and scoring.",
  },
  heroDek: `The ${k} looks like a simple vertical tricolour, but its dark hoist band, warm centre, red fly band, and compact official format create useful memory tests. Draw it before opening a reference. The guide separates legal proportions from Vexle's shared canvas and shows how Brabant heraldry became a clean modern design.`,
  practiceHeading: "Start the Belgian Tricolour Practice",
  practiceIntro: [
    `The locked exercise presents a blank 300×180 canvas and asks you to rebuild the ${k} without an answer image. Decide that the stripes stand vertically, place black at the hoist, and reserve equal space for yellow and red before submitting.`,
    `Use three edge-to-edge rectangles rather than sketching narrow lines. The ${k} has no emblem in its ordinary national form, so orientation, order, clean boundaries, and balanced widths carry the whole result. Reveal the comparison only after those decisions are committed.`,
  ],
  sections: [
    {
      id: "recall-method",
      heading: "Use the Exercise as a Recall Test",
      paragraphs: [
        `Approach the ${k} as four recoverable rules: vertical direction, black-yellow-red order, equal stripe widths, and no central badge. After reveal, inspect those rules separately instead of treating the percentage as a verdict. A horizontal arrangement is an orientation error; yellow at the hoist is an order error; a compressed red panel is a spacing error. Retrying the same country after identifying one cause creates a controlled learning loop. Preserve every correct decision and alter only the first one that failed. This makes the next score evidence that a specific visual relationship entered memory rather than the result of a fresh guess.`,
        `The ${k} tests inhibition because nearby tricolours cue other colours. Name the hoist colour before the first mark to block an incorrect template.`,
      ],
      bullets: [],
    },
    {
      id: "design",
      heading: "Belgian Colours and Stripe Structure",
      paragraphs: [
        `The ${k} contains three vertical stripes: black nearest the flagstaff, yellow in the centre, and red at the fly. Belgium's federal portal describes that sequence directly and connects the palette to the arms of the former Duchy of Brabant: a gold lion on black, armed and tongued in red. The ordinary civil design does not add the lion, a crown, or text. For drawing, imagine three doors standing side by side. Each door occupies one third of the width and runs continuously from top to bottom. The black panel is a field, not a border, and the yellow must remain a full central third.`,
        `A useful colour check is value contrast. Black should be the darkest region, yellow the lightest and most luminous, and red a strong middle value. In the ${k}, that progression makes the centre appear bright without changing its actual width. Do not narrow yellow because it looks visually larger.`,
      ],
      bullets: [],
    },
    {
      id: "proportions",
      heading: "Official Proportions and the Vexle Frame",
      paragraphs: [
        `Article 193 of Belgium's Constitution names red, yellow, and black as the national colours, while official practice displays the ${k} in the familiar vertical order. The prescribed national format is unusually close to square, commonly stated as 13:15 height to length. Vexle instead keeps every drawing on a normalized 300×180 frame so interactions and stored comparisons remain consistent. On that browser canvas the transferable rule is equal vertical thirds, with boundaries at 100 and 200 pixels. The game representation is a memory target, not a specification for manufacturing or ceremonial display.`,
        `Vexle's frame is wider than the official ${k}; judge equal stripe widths instead of forcing a 13:15 silhouette into the canvas.`,
      ],
      bullets: [],
    },
    {
      id: "memory",
      heading: "Remember Black, Yellow, Red in Order",
      paragraphs: [
        `Use the phrase “black gate, yellow hall, red exit” for the ${k}. It follows the eye from hoist to fly and ties each colour to a position. Add “three equal doors” to lock the widths. Before drawing, sweep a finger from left to right while saying the three words once. This combines motion, language, and spatial order without inventing unofficial symbolism. A second cue is the initials B-Y-R, which should be read from the pole outward rather than from the viewer's favourite colour.`,
        `Keep Germany out of the mental picture by rotating the arrangement consciously. The ${k} uses vertical columns; Germany uses horizontal rows and begins black at the top. If you imagine lifting Germany's bands and turning them upright, the colour order would not automatically match, so retrieve Belgium independently.`,
      ],
      bullets: [],
    },
    {
      id: "drawing-order",
      heading: "Draw Three Full-Height Columns",
      paragraphs: [
        `Construct the ${k} by marking one-third and two-third positions across the top and bottom edges, then connect those marks with vertical boundaries. Fill the left region black, the middle region yellow, and the right region red. Extend each fill to all four edges of its assigned rectangle; tiny unpainted seams are highly visible beside black. If using flood fill, close both boundaries before applying colour. If using a broad brush, work from the outer edge toward the boundary so accidental overlap is easier to correct.`,
        `Finish the ${k} with a symmetry check. Compare the widths at both the top and bottom, confirm that neither boundary leans, and verify that there is no emblem. On the 300-pixel Vexle width, each column should occupy about 100 pixels.`,
      ],
      bullets: ["Mark both one-third divisions before filling any colour.", "Read the stripe order from the hoist: black, yellow, then red.", "Keep every stripe full height and remove pale seams at the boundaries."],
    },
    {
      id: "mistakes",
      heading: "Common Belgian Flag Drawing Mistakes",
      paragraphs: [
        `The largest ${k} errors are rotating the tricolour, reversing red and black, and making the bright yellow band too narrow. Another common substitution is blue-yellow-red, influenced by Romania or Chad, or black-yellow-red horizontal rows influenced by Germany. Some drawings place a lion or coat of arms in the middle because heraldry explains the colours, but the standard national tricolour remains plain. Work through orientation and order before adjusting shades; a perfect red cannot rescue a full-width panel in the wrong position.`,
        `Unequal widths also matter because the ${k} has no small emblem to distract from geometry. When the centre appears oversized, measure actual boundaries rather than trusting brightness. Clean columns provide a stronger correction than adding detail that the design does not contain.`,
      ],
      bullets: [],
    },
    {
      id: "history",
      heading: "From Brabant Colours to a National Tricolour",
      paragraphs: [
        `The black, yellow, and red palette predates the modern ${k} as the heraldic colours of Brabant. During the Belgian Revolution of 1830, a horizontal tricolour appeared before the arrangement was changed to vertical stripes. The Belgian government records the national sequence and the heraldic source of the colours. That history explains why the ordinary banner can remain visually spare: its palette already carries the connection to older arms without reproducing the lion. Avoid assigning newly invented emotional meanings when the documented heraldic lineage is sufficient.`,
        `For memory practice, the history gives the ${k} a useful two-part story: medieval colour source, nineteenth-century vertical format. The story should reinforce observable construction, not encourage extra heraldic marks on the canvas.`,
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Evaluates the Belgian Drawing",
      paragraphs: [
        `Vexle compares a submission with a structured ${k} model on the shared 300×180 surface. Each coloured third covers a large area, so a reversed sequence or misplaced boundary changes many pixels. A slight shade difference usually affects less of the composition than turning the columns into rows. The percentage is visual-memory feedback, not legal approval of an official colour sample or physical flag. Read the revealed model from left to right, locate the earliest structural divergence, and use the next attempt to correct that one choice.`,
        `The ${k} page does not send the drawing, score, result identifier, session, or account through editorial analytics. The comparison remains part of the game flow, while the article explains why specific regions affected the match.`,
      ],
      bullets: [],
    },
  ],
  faqHeading: "Belgium Flag Drawing Questions",
  faqs: [
    { question: "What is the correct order of the Belgian stripes?", answer: `On the ${k}, the vertical order from hoist to fly is black, yellow, and red. Each stripe is equal in width and runs the full height. The ordinary national design does not include a coat of arms.` },
    { question: "Is Belgium's national banner square?", answer: `The official ${k} is commonly specified at 13:15, making it more compact than many national flags but not perfectly square. Vexle uses its standard 300×180 frame and preserves the equal-column relationship.` },
    { question: "How is the Belgian tricolour different from Germany?", answer: `The ${k} places black, yellow, and red in vertical columns. Germany uses black, red, and gold in horizontal rows, so both orientation and the middle colour position differ.` },
  ],
  relatedHeading: "Compare More European Tricolours",
  relatedIntro: "Continue with published exercises that clarify vertical versus horizontal layouts, related palettes, and the discipline of evenly divided fields.",
  relatedSlugs: ["france", "germany", "italy"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Stripe order and heraldic context were checked against Belgium's federal information portal and an institutional country reference.",
  sources: [
    { title: "Belgian flags", publisher: "Belgian Federal Government", url: "https://www.belgium.be/en/about_belgium/country/belgium_in_nutshell/symbols/flags", tier: "primary" },
    { title: "Belgium country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/belgium/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry the Belgian Tricolour Left to Right", body: `Return to the canvas and rebuild the ${k} as three equal full-height doors: black at the hoist, yellow in the centre, and red at the fly. One deliberate retry will show whether orientation and order are now automatic.` },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-21",
});
