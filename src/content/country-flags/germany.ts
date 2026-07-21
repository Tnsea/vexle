import { defineCountryFlagPage } from "./schema";

export const germanyFlagPage = defineCountryFlagPage({
  slug: "germany",
  code: "de",
  country: "Germany",
  primaryKeyword: "Germany flag",
  secondaryKeywords: ["German flag drawing", "black red gold tricolour", "Germany flag proportions", "Bundesflagge", "horizontal tricolour practice"],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: "Germany Flag Drawing Practice, Colours and History",
    description: "Draw the Germany flag from memory and learn its black, red, and gold horizontal bands, official 3:5 ratio, democratic history, mistakes, and scoring.",
    h1: "Draw the Germany Flag From Memory",
    ogTitle: "Germany Flag Drawing Practice and Tricolour Guide",
    ogDescription: "Try a locked German flag exercise, then review black-red-gold order, equal bands, official dimensions, historical meaning, memory cues, and scoring.",
  },
  heroDek: "The Germany flag reduces national symbolism to three equal horizontal bands, making sequence and proportion the whole challenge. A memory attempt quickly exposes whether black, red, and gold are stored as an ordered design or only as a familiar palette. Draw first, then use the measured construction and democratic history below to sharpen a second round.",
  practiceHeading: "Start the Germany Flag Practice",
  practiceIntro: [
    "This fixed-country round always loads Germany. Draw the Germany flag on Vexle's empty 300×180 canvas and reveal the answer only after all three horizontal fields reach the frame. The locked context hides Skip, random next, and other mode tabs, but keeps rectangles, fill, undo, hint, replay, sharing, and the normal server-scored result.",
    "Set the two horizontal boundaries before choosing a cleanup tool. The Germany flag contains no emblem to distract from uneven thirds, so a small band-height error remains visible across the full width. After comparison, Retry Germany repeats the same code. Use that second attempt to correct order or spacing directly instead of switching to another prompt and losing the immediate lesson.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the Germany Flag Exercise Works",
      paragraphs: [
        "Recall the Germany flag by naming its colours from top to bottom and dividing the canvas into three equal horizontal regions. Make the first drawing with no external reference. At reveal, check order, height, horizontal alignment, and edge coverage as separate questions. If red occupies too much space, the issue is measurement; if gold is at the top, the issue is sequence. Press Retry Germany and correct the identified rule while it is still active in memory. This retrieve–compare–repeat pattern is intentionally simple. The percentage supplies a consistent visual benchmark, but the three-region diagnosis is what turns one result into a better next attempt.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "Germany Flag Colours and Structure",
      paragraphs: [
        "The Germany flag is a horizontal tricolour with equal black, red, and gold bands from top to bottom. Germany's Basic Law states that the federal flag shall be black, red, and gold, and the Bundestag describes these as colours associated with unity and freedom. Gold should not be replaced by a dull brown, and it is described as gold even when a flat yellow display colour represents it on screen. The civil federal flag taught here has no eagle or coat of arms. For drawing, think of one rectangle split by two perfectly parallel lines, with each colour touching both the hoist and fly edges.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Official Germany Flag Proportions Versus Vexle",
      paragraphs: [
        "The standard Germany flag uses a height-to-length ratio of 3:5 and three equal horizontal stripes. Vexle's normalized 300×180 canvas has exactly the same outer proportion because 180:300 simplifies to 3:5. Each band is therefore 60 pixels high in the game model, with boundaries at y=60 and y=120. This unusually direct mapping makes the page useful for learning official large-scale relationships, but the browser image still is not a production colour or textile specification. Government rules and approved colour references govern formal manufacture and display. Vexle preserves the geometry for memory scoring while storing the model version and canonical asset hash with results.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "A Germany Flag Memory Strategy",
      paragraphs: [
        "Remember the Germany flag as a movement from dark to bright: black at the top, red through the centre, and gold at the bottom. Say “black-red-gold” as one fixed phrase rather than three independent colours. Then picture two horizontal cuts at one third and two thirds of the height. A useful confusion check is Belgium: it shares black, yellow or gold, and red, but arranges vertical bands in a different order. Germany is horizontal and puts red in the middle. Rehearsing orientation together with sequence prevents a common category error that colour memory alone cannot catch. No symbols or extra divisions need to be retained.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw Three Equal Horizontal Bands",
      paragraphs: [
        "Construct the Germany flag with three full-width rectangles. On Vexle, place black from y=0 to 60, red from y=60 to 120, and gold from y=120 to 180. You can fill the whole field gold first and overlay black and red, or draw all three regions separately. Whichever method you choose, snap each shape to the left and right edges and avoid thin unpainted seams between rows. Rectangles are more reliable than a broad brush for these long straight boundaries. Before reveal, compare the heights visually and confirm that the red band shares one boundary with black and one with gold, without overlap or a fourth accidental stripe.",
      ],
      bullets: ["Mark y=60 and y=120 before painting broad areas.", "Use full-width rectangles so both long boundaries remain horizontal.", "Read the final order aloud from top to bottom: black, red, gold."],
    },
    {
      id: "common-mistakes",
      heading: "Common German Tricolour Mistakes",
      paragraphs: [
        "The most frequent Germany flag errors are reversing black and gold, drawing vertical bands, or making the central red section taller than its neighbours. Another mistake is using bright lemon yellow without remembering that the colour is named gold, although screens necessarily use a flat digital approximation. Do not add the federal eagle to the plain civil federal flag in this exercise; state authorities use related service flags with an emblem, but that is a different model. Avoid outlines, lettering, gradients, or shaded metallic effects. A narrow blank seam can also create a visible fourth line, so make rectangles meet exactly. Correct geometry first, then compare colour choice.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "Black, Red, and Gold in German History",
      paragraphs: [
        "Black, red, and gold became connected with nineteenth-century movements for German unity and political freedom and were used by the Frankfurt Parliament of 1848–49. The Weimar Republic adopted them, while later regimes used different national colours and symbols. In 1949, the Parliamentary Council chose black, red, and gold for the Federal Republic, and Article 22 of the Basic Law anchored the Germany flag in the constitutional order. East Germany used the same tricolour before adding its state emblem in 1959. Following reunification in 1990, the plain black-red-gold federal flag represented the unified country. The Bundestag presents the colours today as an established state symbol with broad identification.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores Equal Bands",
      paragraphs: [
        "Vexle compares the Germany flag submission with a complete three-region horizontal model. Because every boundary runs across the full width, shifting one by a few pixels changes a long area and can affect the result more than a small edge blemish. Correct top-to-bottom colour order is equally important; a neat reversed tricolour remains structurally wrong. The score is a visual practice measure, not official certification of colour or fabrication. Review the broad comparison, replay the stroke order when helpful, and retry with exact 60-pixel thirds on the normalized frame. Country-page analytics contain only the two-letter code and destination category, excluding image, score, result, session, and account data.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "Germany Flag Drawing Questions",
  faqs: [
    {
      question: "What is the top-to-bottom colour order?",
      answer: "The Germany flag reads black, red, and gold from top to bottom. All three bands are equal in height and run the full width. Remember the colours as one fixed phrase and pair it with horizontal orientation to avoid confusing the design with a vertical tricolour.",
    },
    {
      question: "Should I draw the federal eagle?",
      answer: "No. The civil Germany flag taught in this exercise is the plain black-red-gold horizontal tricolour. A related federal service flag includes an eagle for official authorities, but adding that emblem changes the target and reduces the match to Vexle's selected model.",
    },
    {
      question: "Does Vexle use the official outer ratio?",
      answer: "Yes for the outer geometry: the standard Germany flag is 3:5 in height to length, and Vexle's 180×300 surface simplifies to the same ratio. Each normalized band is 60 pixels high. Formal colour and material specifications still come from official authorities, not the game canvas.",
    },
  ],
  relatedHeading: "Compare Another Tricolour",
  relatedIntro: "Published guides will let you move from equal horizontal thirds to vertical thirds, a central disc, or alternating stripes. The related list is filtered at build and render time so only released destinations become public links.",
  relatedSlugs: ["france", "italy", "greece"],
  sourcesHeading: "Sources and Editorial Review",
  sourcesIntro: "Constitutional status and historical context were checked against the German Bundestag and Basic Law.",
  sources: [
    { title: "Black, red and gold", publisher: "German Bundestag", url: "https://www.bundestag.de/en/parliament/symbols/flag", tier: "primary" },
    { title: "Symbols of state", publisher: "German Bundestag", url: "https://www.bundestag.de/en/parliament/symbols/symbols-197916", tier: "primary" },
  ],
  finalCta: {
    heading: "Retry With Exact Thirds",
    body: "Draw the Germany flag again using full-width black, red, and gold rectangles at 0–60, 60–120, and 120–180 pixels. Keep the boundaries parallel, cover every edge, and reveal only after reading the order aloud.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-20",
});
