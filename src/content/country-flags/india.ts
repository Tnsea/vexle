import { defineCountryFlagPage } from "./schema";

export const indiaFlagPage = defineCountryFlagPage({
  slug: "india",
  code: "in",
  country: "India",
  primaryKeyword: "India flag",
  secondaryKeywords: ["Indian tricolour drawing", "Ashoka Chakra", "India flag proportions", "saffron white green flag", "24 spoke wheel"],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: "India Flag Drawing Practice, Chakra and Proportions",
    description: "Draw the India flag from memory and learn its saffron, white, and green bands, 24-spoke Ashoka Chakra, official 2:3 ratio, history, and scoring.",
    h1: "Draw the India Flag From Memory",
    ogTitle: "India Flag Drawing Practice and Ashoka Chakra Guide",
    ogDescription: "Take a locked Indian tricolour exercise, then study its colour order, centred wheel, official dimensions, history, memory method, and mistakes.",
  },
  heroDek: "The India flag balances three broad horizontal fields with a finely structured wheel at the centre. That contrast makes it an excellent memory exercise: the bands reward confident proportion, while the Ashoka Chakra tests placement, scale, and repeated detail. Draw before studying, then use the official rules and practical construction sequence below to improve a second attempt.",
  practiceHeading: "Start the India Flag Practice",
  practiceIntro: [
    "This country exercise always loads India. Draw the India flag on the blank normalized canvas without viewing the answer, then choose Reveal & compare when the bands and central wheel are complete. Fixed-country mode removes random next, Skip, and other game-mode tabs, while preserving undo, hint, replay, sharing, and the existing server-side scoring path.",
    "Place the three equal bands before working on the wheel. The India flag can lose its balance when the Chakra is treated as decoration rather than a centred structural element. If the first result exposes a wrong colour order or an oversized wheel, use Retry India immediately. The repeated prompt keeps attention on a specific correction instead of replacing the challenge with an easier national design.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the India Flag Exercise Works",
      paragraphs: [
        "Begin by recalling the India flag as a set of rules rather than as a small image: saffron above, white in the centre, green below, and a navy wheel in the middle. Build those rules from largest to smallest on the hidden-reference canvas. After reveal, inspect the boundaries, centre point, wheel diameter, and spoke rhythm separately. A clean tricolour with a displaced Chakra needs a different correction from a well-centred wheel inside unequal bands. Retry the same prompt and change the failing decision first. This retrieve–compare–correct loop turns the score into feedback, while the locked country and hidden answer keep the exercise focused on active visual memory.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "India Flag Colours and Structure",
      paragraphs: [
        "The India flag consists of three equal horizontal bands: India saffron at the top, white in the middle, and India green at the bottom. A navy-blue Ashoka Chakra sits at the centre of the white band. The wheel has twenty-four equally spaced spokes and is based on the Lion Capital of Ashoka at Sarnath. Government guidance describes the band order, equal widths, wheel colour, and spoke count. For drawing, separate the Chakra into an outer ring, a centre, and radial lines. The white band is not empty background; it is a defined third that frames the wheel and must remain visible around its full circumference.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Official India Flag Proportions Versus Vexle",
      paragraphs: [
        "The Flag Code specifies the India flag at a height-to-length ratio of 2:3, with three equal-width horizontal panels. The Ashoka Chakra should be as close as practicable to twenty-four equally spaced spokes, and its intended size fits clearly inside the white band. Vexle continues to use a 300×180 surface, whose height-to-length ratio is 3:5. In that normalized frame each band is exactly 60 pixels high, and the wheel remains centred at 150,90. These game measurements produce consistent comparison with existing results, but they are not a substitute for Bureau of Indian Standards specifications, textile rules, or statutory display guidance when creating an official physical flag.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "An India Flag Memory Strategy",
      paragraphs: [
        "Remember the India flag as “sunlight, space, soil, wheel.” Saffron occupies the upper sky-like position, white provides visual space, green anchors the bottom, and the navy Chakra turns at the centre. The phrase is a positional device, not an official interpretation of every colour. Add the number 24 to the mental picture by imagining a clock with twice as many divisions. Before drawing, say the vertical order and locate the exact canvas centre. If you can recover the three bands and centre point independently, the detailed wheel becomes a manageable construction problem instead of an uncertain emblem floating somewhere in the middle region.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw the Tricolour and Chakra in Layers",
      paragraphs: [
        "Construct the India flag with rectangles first. Fill the upper third saffron, leave or paint the middle third white, and fill the lower third green. Confirm both boundaries are horizontal and equally spaced. Mark the centre of the canvas, draw a navy outer circle within the white band, and place a small central hub. Add spokes as opposite pairs so the wheel stays balanced: vertical, horizontal, diagonal, then the remaining intervals. A line or brush tool can work if each stroke begins at the hub and ends at the ring. Keep navy marks out of the saffron and green bands, and reserve edge cleanup until the wheel's diameter and centre are correct.",
      ],
      bullets: ["Divide the height into three equal regions before choosing emblem size.", "Anchor the wheel at the exact intersection of the canvas midlines.", "Add spokes in opposite pairs to distribute twenty-four marks evenly."],
    },
    {
      id: "common-mistakes",
      heading: "Common Indian Tricolour Drawing Mistakes",
      paragraphs: [
        "The most visible India flag errors are reversing saffron and green, shrinking the white band, or placing the Chakra above or below centre. Another common shortcut is drawing a solid blue disc. The emblem is a wheel with an open interior and twenty-four spokes, not a filled circle. A twelve-spoke clock or a generic ship's wheel also loses defining detail. Keep the outer ring fully inside the white region and avoid making it touch both colour boundaries. Do not add the Lion Capital, text, a border, or a second emblem. When time is limited, preserve correct bands, centre, ring, and balanced spokes rather than overworking tiny irregular lines.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "Adoption and Meaning in Brief",
      paragraphs: [
        "The Constituent Assembly adopted the present India flag on 22 July 1947, shortly before independence. Its form developed from earlier national movement designs, with the Ashoka Chakra replacing the spinning wheel in the centre. Government materials describe saffron as strength and courage, white as peace and truth, green as fertility, growth, and auspiciousness, and the Chakra as a representation of the wheel of law and continuing movement. Those official explanations provide context, but a drawing should remain faithful to the visual definition: three equal bands and a navy twenty-four-spoke wheel. Current display and manufacture are governed by law and the Flag Code, including later amendments.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores Bands and Spokes",
      paragraphs: [
        "Vexle compares the India flag drawing with a structured complete model on the shared 300×180 canvas. The three fields establish large colour coverage, while the Chakra contributes central emblem accuracy. A wheel that is beautifully detailed but far off centre cannot compensate for major misplaced regions. Conversely, tiny spoke imperfections may have less effect than turning the ring into a large solid disc. The result is a practice similarity score, not legal approval for official use. Compare the broad boundaries first, replay the drawing sequence if useful, and retry one error class at a time. Country-page analytics exclude the score, bitmap, result ID, session, and account.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "India Flag Drawing Questions",
  faqs: [
    {
      question: "How many spokes does the Ashoka Chakra have?",
      answer: "The navy-blue wheel on the India flag has twenty-four equally spaced spokes. Draw an outer ring and centre hub, then add opposite spoke pairs to keep the distribution balanced. It should read as a wheel, not as a solid blue disc or a twelve-mark clock face.",
    },
    {
      question: "What is the order of the three colours?",
      answer: "On the India flag, saffron is the top band, white is the middle band, and green is the bottom band. All three are equal in height. The navy Ashoka Chakra is centred within the white band and should not overlap either coloured region.",
    },
    {
      question: "Why is the practice canvas 300×180?",
      answer: "Vexle normalizes the India flag and every existing Draw model to a 300×180 scoring canvas so stored scores, replays, and comparisons remain compatible. The official flag ratio is 2:3, so the page distinguishes legal construction from the game's fixed 3:5 learning frame.",
    },
  ],
  relatedHeading: "Continue With Colour Bands or a Central Emblem",
  relatedIntro: "Published related guides will let you compare this wheel-centred tricolour with a disc, maple leaf, or plain three-band design. The directory never links to a draft country, even when its content is available in an authorized preview.",
  relatedSlugs: ["japan", "france", "canada"],
  sourcesHeading: "Sources and Editorial Review",
  sourcesIntro: "Design, law, and display details were checked against Government of India materials.",
  sources: [
    { title: "National flag, emblem, and anthem documents", publisher: "Ministry of Home Affairs, Government of India", url: "https://www.mha.gov.in/en/documents/national-flag-emblem-anthem", tier: "primary" },
    { title: "Flag Code of India, 2002", publisher: "Ministry of Home Affairs, Government of India", url: "https://www.mha.gov.in/sites/default/files/FlagCode_E_31122021.pdf", tier: "primary" },
  ],
  finalCta: {
    heading: "Retry With the Centre Fixed First",
    body: "Draw the India flag again by placing equal saffron, white, and green thirds, marking the exact centre, and building the navy ring and twenty-four spokes as balanced pairs. Let the broad geometry settle before refining the emblem.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-20",
});
