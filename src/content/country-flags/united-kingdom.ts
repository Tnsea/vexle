import { defineCountryFlagPage } from "./schema";

export const unitedKingdomFlagPage = defineCountryFlagPage({
  slug: "united-kingdom",
  code: "gb",
  country: "United Kingdom",
  primaryKeyword: "UK flag",
  secondaryKeywords: ["Union Flag drawing", "Union Jack", "British flag proportions", "cross and saltire flag", "draw the British flag"],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: "UK Flag Drawing Practice, Crosses and Proportions",
    description: "Draw the UK flag from memory and learn how its three patron-saint crosses layer, why diagonals are offset, approved ratios, history, and scoring.",
    h1: "Draw the UK Flag From Memory",
    ogTitle: "UK Flag Drawing Practice and Union Flag Structure",
    ogDescription: "Try a locked Union Flag exercise, then study its layered saltires, central cross, approved dimensions, orientation cues, common errors, and history.",
  },
  heroDek: "The UK flag is familiar but not fully symmetrical: white and red diagonal elements change their offsets around a dominant upright cross. A memory drawing reveals whether you know that construction or only recognize the finished pattern. Start without a reference, then use the layer order and orientation checks below to rebuild it deliberately.",
  practiceHeading: "Start the UK Flag Practice",
  practiceIntro: [
    "This exercise is locked to the United Kingdom. Draw the UK flag on Vexle's blank 300×180 canvas and reveal the comparison only after the blue field, diagonals, borders, and central cross are in place. Random navigation and alternative game modes stay hidden here, while drawing tools, structural hint, replay, share, and server scoring continue to work.",
    "Work from the widest background layers toward the narrow red foreground elements. The UK flag becomes confused when its crosses are drawn as unrelated lines, so establish a shared centre and consistent angles first. After the score, Retry United Kingdom returns to the same model. That immediate second attempt is valuable because the diagonal offset rules are easier to correct while the comparison remains visible in memory.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the UK Flag Exercise Works",
      paragraphs: [
        "Before drawing, describe the UK flag as a blue field carrying two diagonal saltires and one upright cross, with white borders separating red from blue. Make the first attempt without consulting a reference. On reveal, inspect the centre, diagonal angles, border thicknesses, and orientation of the red diagonal portions. A design that looks broadly correct can still be upside down because the diagonal counterchange is directional. Retry the same prompt and rebuild the layers in a fixed sequence. The result score is most useful when paired with this diagnosis; country locking prevents the second round from becoming a different flag and preserves a clear test of corrected memory.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "UK Flag Colours and Layered Structure",
      paragraphs: [
        "The UK flag uses a blue field, the broad white diagonal saltire of Saint Andrew, the narrower red diagonal saltire of Saint Patrick with white fimbriation, and the red upright cross of Saint George with a white border. The diagonal red elements are not simply centred inside every white diagonal; their counterchanged offset gives the design a correct top and bottom. The College of Arms describes the heraldic layering and supplies approved artwork. For practice, think in stacked masks: blue rectangle, broad white X, directional red diagonal parts, broad white plus sign, and narrower red plus sign. Every layer meets at one geometric centre.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Approved UK Flag Proportions Versus Vexle",
      paragraphs: [
        "The 1801 proclamation defines the heraldic design of the UK flag but does not fix one universal overall ratio or exact component dimensions. The College of Arms approves a 5:3 length-to-height version commonly used on land and a 2:1 version commonly used at sea. Vexle's 300×180 canvas is exactly 5:3 in length to height, so its outer frame matches the approved land ratio. The internal scoring model remains a normalized structural interpretation designed for browser play, not a replacement for downloadable official artwork. Anyone manufacturing or formally displaying the flag should follow the appropriate authority and context rather than infer dimensions from game pixels.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "A UK Flag Orientation Strategy",
      paragraphs: [
        "Remember the UK flag as “white X, red offset X, white plus, red plus.” That phrase preserves layer order and stops the central red cross from being buried under diagonal work. For orientation, look at the upper-hoist corner: the broader white diagonal sits above the red diagonal there. Imagine the hoist as the flagpole side on the left. If the red stripe appears above the wider white portion in that corner, the design has likely been inverted. Rehearse the corner rule before drawing, then create one centre point and four diagonal destinations. A directional cue is more reliable than assuming the Union design can be rotated or mirrored without changing.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw the Union Layers in Order",
      paragraphs: [
        "Fill the UK flag field blue. Draw a broad white diagonal cross from corner to corner, keeping both arms centred on the same intersection. Add the narrower red diagonal elements with the correct counterchanged offsets and visible white separation. Next draw a broad white vertical rectangle and horizontal rectangle through the centre. Finish with narrower red vertical and horizontal bars inside that border. Rectangles work well for the upright cross; controlled lines or polygons suit the diagonals. Clean the centre last, where many shapes overlap. Before submitting, inspect all four corners for a consistent direction and verify that red never touches the blue field without a white separation.",
      ],
      bullets: ["Place one centre point before drawing any cross arm.", "Keep white fimbriation visible around every red component.", "Check the upper-hoist diagonal offset to catch an upside-down construction."],
    },
    {
      id: "common-mistakes",
      heading: "Common Union Flag Drawing Mistakes",
      paragraphs: [
        "The most common UK flag shortcut is a perfectly symmetric red X centred inside a white X. That loses the directional counterchange and can make the design reversible when it is not. Another error is drawing the central red cross directly on blue without its white border. Unequal diagonal angles, a drifting centre, or crossbars that stop short of the edges also disrupt the composition. Avoid adding stars, a crown, lions, lettering, or a coat of arms. The names Union Flag and Union Jack are both widely encountered, though official guidance often uses Union Flag. In Vexle, the prompt country and code identify one model regardless of the informal naming choice.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "How the Union Design Developed",
      paragraphs: [
        "An earlier union banner combined the crosses of Saint George for England and Saint Andrew for Scotland after the crowns were united in the seventeenth century. The present UK flag dates from 1801, when the diagonal cross associated with Saint Patrick was incorporated following the union with Ireland. Wales is not represented by a separate element because it was already legally united with England when the first design was formed. The layered crosses communicate political history through heraldic construction, but they should not be read as a simple map of today's devolved nations. The official design is defined by proclamation, and the College of Arms provides authoritative modern renderings in accepted ratios.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores the Cross System",
      paragraphs: [
        "Vexle compares the UK flag attempt with a complete layered structural model. Blue field coverage, diagonal bands, white separation, and the upright cross all contribute to similarity. Because the design contains long edges, a small angular error can affect many pixels, while one rough intersection may matter less. The current model supports memory practice and consistent replay on a 300×180 frame; it does not claim that a drawing is an approved heraldic master. Use the result image to inspect layers from back to front, replay where a centre drift began, and retry the same prompt. Analytics contain code and destination category only, never the drawing or score.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "UK Flag Drawing Questions",
  faqs: [
    {
      question: "Is the Union design vertically symmetrical?",
      answer: "No. The diagonal red saltire on the UK flag is counterchanged within its white separation, which creates a correct orientation. In the upper-hoist corner, the wider white portion appears above the red diagonal. Mirroring or rotating the construction can therefore make it visibly wrong.",
    },
    {
      question: "What overall ratio should I use?",
      answer: "The College of Arms approves UK flag versions at 5:3 for common land use and 2:1 for common sea use because the proclamation itself does not prescribe one universal proportion. Vexle's 300×180 frame is 5:3, matching the approved land outline.",
    },
    {
      question: "Why is Wales not shown as a separate symbol?",
      answer: "The present UK flag developed from an earlier union of English and Scottish crosses and added the Saint Patrick saltire in 1801. Wales was already united with England when the first union design arose, so a separate Welsh element was not incorporated into this heraldic composition.",
    },
  ],
  relatedHeading: "Continue With Another Cross or Layered Flag",
  relatedIntro: "Once reviewed destinations are public, compare this directional cross system with a simpler canton cross, a centred disc, or a bold emblem. All related links are filtered by release status at render time.",
  relatedSlugs: ["greece", "united-states", "canada"],
  sourcesHeading: "Sources and Editorial Review",
  sourcesIntro: "Heraldic design, accepted ratios, and historical wording were checked against authoritative United Kingdom institutions.",
  sources: [
    { title: "Approved Union Flag designs", publisher: "College of Arms", url: "https://www.college-of-arms.gov.uk/resources/union-flag-approved-designs", tier: "primary" },
    { title: "Union Flag flying guidance", publisher: "Government of the United Kingdom", url: "https://www.gov.uk/guidance/designated-days-for-union-flag-flying", tier: "primary" },
  ],
  finalCta: {
    heading: "Retry From the Back Layer Forward",
    body: "Draw the UK flag again by building blue, the broad white saltire, offset red diagonals, the white upright border, and the red central cross in that order. Finish with an upper-hoist orientation check before revealing.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-20",
});
