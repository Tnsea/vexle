import { defineCountryFlagPage } from "./schema";

export const unitedStatesFlagPage = defineCountryFlagPage({
  slug: "united-states",
  code: "us",
  country: "United States",
  primaryKeyword: "American flag",
  secondaryKeywords: ["United States flag drawing", "Stars and Stripes", "US flag proportions", "fifty star flag", "thirteen stripe flag"],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: "American Flag Drawing Practice, Stars and Proportions",
    description: "Draw the American flag from memory and study its 13 stripes, 50-star union, official 10:19 proportions, history, common errors, and scoring.",
    h1: "Draw the American Flag From Memory",
    ogTitle: "American Flag Drawing Practice and Structure Guide",
    ogDescription: "Try a locked Stars and Stripes drawing round, then learn the stripe rhythm, fifty-star union, legal proportions, memory cues, and scoring priorities.",
  },
  heroDek: "The American flag combines a repeated stripe rhythm with a dense field of stars, so it tests both large-scale composition and patient symbol placement. Draw it once with no reference, then use the measured construction, historical context, and error checklist below to decide which details deserve precision and which can be improved on a focused retry.",
  practiceHeading: "Start the American Flag Practice",
  practiceIntro: [
    "The canvas below always requests the United States. Reconstruct the American flag from memory on Vexle's 300×180 normalized surface, then reveal the model when your large regions and stars are complete. The answer remains hidden beforehand, and the locked mode removes Skip and random-next controls so a difficult constellation cannot be avoided by changing countries.",
    "Begin with the thirteen horizontal units and reserve the upper hoist for the blue union. The American flag contains far more repeated marks than a simple tricolour, so use clean rows instead of chasing every star freehand. A spoiler-safe hint can describe structure, and Retry United States opens the same prompt after scoring. The replay and sharing tools remain available without exposing private drawing data in analytics.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the American Flag Exercise Works",
      paragraphs: [
        "Treat the round as a sequence of retrieval decisions. First state the American flag rules from memory: thirteen stripes, red at the top and bottom, a blue union in the upper hoist, and fifty white stars. Then block those regions on the blank canvas without consulting another tab. After reveal, compare the stripe count, canton footprint, and star rows separately. A lower score may come from one large misplaced union rather than dozens of imperfect star tips. Retry while the diagnosis is specific, and correct the largest error first. The country-page mode keeps both attempts tied to the same design, whereas ordinary random Practice remains frozen to its earlier 89-country pool.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "American Flag Colours and Structure",
      paragraphs: [
        "The American flag has thirteen equal horizontal stripes, seven red and six white, with red beginning and ending the sequence. A dark blue rectangular union occupies the upper hoist and covers the height of seven stripes. Fifty white five-pointed stars appear in nine staggered horizontal rows: five rows of six alternating with four rows of five. USAGov connects the thirteen stripes with the original colonies and the fifty stars with the states. In a drawing exercise, organize the design into three levels: the full stripe field, the union rectangle, and the repeated star grid. Solving them in that order prevents small symbols from distracting you from the dominant geometry.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Official American Flag Proportions Versus Vexle",
      paragraphs: [
        "Federal specifications define the American flag at a height-to-length ratio of 10:19, with detailed measurements for the union and star spacing. Vexle's scoring surface is 300×180, or 3:5, so it is not a manufacturing diagram at the legal 10:19 ratio. The normalized model preserves the recognizable relationships inside that frame: thirteen equal stripes, a seven-stripe-high union, and a regular fifty-star arrangement. Divide 180 pixels by thirteen to estimate the band unit, accepting fractional boundaries rather than rounding every row differently. Use the on-screen model to improve memory and composition; use federal specifications when accurate physical fabrication or official procurement is the goal.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "An American Flag Memory Strategy",
      paragraphs: [
        "Remember the American flag with the numbers 13–7–50–9: thirteen total stripes, seven red stripes, fifty stars, and nine star rows. The red-at-both-edges rule confirms the alternating sequence. For the union, say “six then five” across the staggered rows, beginning with six and ending with six. Visualize the blue rectangle covering the first seven bands rather than memorizing its height as an isolated fraction. Before drawing, rehearse the four numbers once and sketch the large divisions mentally. This compact code reduces counting errors and leaves attention available for spacing. It is more dependable than a vague picture of stars because every number supplies a check against the finished attempt.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw Stripes, Union, Then Stars",
      paragraphs: [
        "Construct the American flag in layers. Fill the canvas white, then place red rectangles in stripe positions one, three, five, seven, nine, eleven, and thirteen. Add the blue union over the upper hoist, ending after the seventh stripe. Next establish nine lightly imagined horizontal star rows and alternate six-star and five-star rows. A star tool is faster and more consistent than a brush; keep every symbol upright and similar in size. Work from the outer row positions toward the middle so spacing remains balanced. Inspect the bottom stripe and the union boundary before submitting, because either large error affects more pixels than a slightly uneven individual star.",
      ],
      bullets: ["Count individual stripes rather than red-white pairs.", "Reserve the union before placing stars so none spill into the striped fly.", "Alternate 6- and 5-star rows to reach fifty without crowding the edges."],
    },
    {
      id: "common-mistakes",
      heading: "Common Stars and Stripes Mistakes",
      paragraphs: [
        "A frequent American flag error is drawing twelve or fourteen stripes after counting colour pairs instead of rows. Another is making the union square; the official union is rectangular, even though its height aligns with seven bands. Star totals often drift when every row has the same count. Alternate six and five across nine rows. The stripe touching the top edge must be red, and no stripe should continue visibly beneath the opaque union. Avoid placing one oversized star for each row or using six-pointed symbols. Do not add state names, an eagle, gold fringe, or a border to the national design used here. Large alignment rules should be fixed before decorative precision.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "History and Symbolism in Brief",
      paragraphs: [
        "The basic striped-and-union pattern dates to the Flag Act of 1777, though the early law did not specify the exact arrangement of the stars. The design evolved as states joined the union. The current fifty-star American flag became official on July 4, 1960, after Hawaii's admission, and USAGov notes that the stars represent fifty states while the stripes represent thirteen original colonies. Federal materials also associate red with valor, white with purity, and blue with vigilance, perseverance, and justice. Historical flags can have fewer stars or different arrangements; this page deliberately teaches the current national version used by Vexle's complete model rather than every earlier variant.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores a Complex Repeated Design",
      paragraphs: [
        "Vexle compares the American flag attempt with a structured current model. The broad stripe field and union placement establish most of the composition, while the star layer tests distribution and symbol coverage. A slightly irregular star may have less effect than a union that is too tall, but omitting rows creates a larger repeated mismatch. The score is a visual training result, not a statement that the drawing complies with federal textile or display rules. Review the side-by-side image, use replay to locate the first structural drift, and retry the same country. Analytics for this journey transmit the country code and destination category only; they omit score, bitmap, result, session, and account data.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "American Flag Drawing Questions",
  faqs: [
    {
      question: "How many red and white stripes are there?",
      answer: "The American flag has thirteen equal horizontal stripes: seven red and six white. Red appears at the top and bottom, so the sequence begins and ends with the same colour. Counting positions 1, 3, 5, 7, 9, 11, and 13 gives the seven red bands.",
    },
    {
      question: "How are the fifty stars arranged?",
      answer: "The current American flag uses nine staggered rows of white five-pointed stars in the blue union. Five rows contain six stars and four intervening rows contain five, creating a 6–5 alternation that totals fifty. Keep their size and spacing consistent rather than drawing a dense random cluster.",
    },
    {
      question: "Why does the Vexle frame differ from 10:19?",
      answer: "The official American flag construction uses a 10:19 height-to-length ratio, while Vexle currently normalizes all scored Draw attempts to 300×180. The exercise preserves defining internal relationships within that shared frame so results remain compatible with existing scoring, replay, and stored model contracts.",
    },
  ],
  relatedHeading: "Practice Another Layered Composition",
  relatedIntro: "After the American flag lesson, published guides can continue with a bold emblem, another canton-and-stripe design, or a simpler band exercise. Related links are generated only from the published manifest, so draft destinations never become crawlable promises.",
  relatedSlugs: ["canada", "greece", "france"],
  sourcesHeading: "Sources and Editorial Review",
  sourcesIntro: "Current structure, symbolism, and display background were checked against federal public-information and legal records.",
  sources: [
    { title: "National symbols and current flag facts", publisher: "USAGov", url: "https://www.usa.gov/flag", tier: "primary" },
    { title: "Title 4, United States Code, Chapter 1", publisher: "U.S. House of Representatives", url: "https://uscode.house.gov/view.xhtml?path=/prelim@title4/chapter1&edition=prelim", tier: "primary" },
  ],
  finalCta: {
    heading: "Retry With the 13–7–50–9 Rule",
    body: "Return to the locked exercise and rebuild the American flag with thirteen bands, seven red positions, a seven-stripe-high union, and fifty stars across nine alternating rows. Correct the largest structural miss before polishing individual points.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-20",
});
