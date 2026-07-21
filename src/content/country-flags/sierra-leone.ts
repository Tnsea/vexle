import { defineCountryFlagPage } from "./schema";

const k = "Sierra Leone flag";

export const sierraLeoneFlagPage = defineCountryFlagPage({
  slug: "sierra-leone", code: "sl", country: "Sierra Leone", primaryKeyword: k,
  secondaryKeywords: ["Sierra Leonean flag drawing", "green white blue flag", "Sierra Leone flag proportions", "West African tricolour", "draw Sierra Leone online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its green-white-blue horizontal order, official proportions, independence history, common errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Sierra Leone Flag Drawing Practice and Tricolour Guide",
    ogDescription: "Try a locked Sierra Leonean exercise, then study green-white-blue bands, dimensions, meaning, memory cues, frequent mistakes, and scoring.",
  },
  heroDek: `The ${k} stacks green, white, and blue in three equal horizontal fields. The palette evokes the country without relying on a star or coat of arms, so sequence and even division carry the entire recognition task. Make a reference-free drawing, reveal the target, and use the construction, independence context, and look-alike checks below to sharpen the next attempt.`,
  practiceHeading: "Start the Sierra Leone Tricolour Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing the answer. Set equal thirds, fill green at the top, reserve white in the centre, and place blue along the lower edge. Complete every corner before revealing.`,
    `The ${k} has no emblem to compensate for a misplaced boundary. Compare order, height, and edge coverage separately, then Retry Sierra Leone with one named correction. The fixed prompt makes improvement easier to interpret than switching to another design.`,
  ],
  sections: [
    { id: "exercise", heading: "Make the First Drawing a Recall Baseline", paragraphs: [
      `State the ${k} as four rules before drawing: horizontal direction, green-white-blue sequence, equal thirds, no symbol. Work from those rules without an external image. After reveal, classify any mismatch. Blue at the top indicates sequence confusion; a thin white centre indicates measurement error; broken coverage indicates tool control. Keep successful choices unchanged during the retry and repair the earliest failed action. This approach turns a percentage into evidence for a specific memory correction. It also prevents the broad familiarity of green, white, and blue from disguising the exact order that makes the national tricolour identifiable.`,
      `This national tricolour begins with green, an unusual top field among simple designs. Naming that first colour before opening the palette is a strong protection against automatic white-first or blue-first patterns.`
    ], bullets: [] },
    { id: "structure", heading: "Green, White, and Blue From Top to Bottom", paragraphs: [
      `The ${k} consists of three equal horizontal stripes: green above white above blue. The national design adopted at independence is plain, with no lion, palm tree, star, lettering, shield, or border. Green reaches both upper corners, blue reaches both lower corners, and white forms a complete central rectangle. Official explanations connect green with natural resources and agriculture, white with unity and justice, and blue with the natural harbour at Freetown and hopes for peace. Symbolic wording can vary, but the physical construction remains three uninterrupted equal fields.`,
      `On this design, white is not a separator line. Give it one full third of the height and protect its clean surface from pale green or blue brush overlap.`
    ], bullets: [] },
    { id: "ratio", heading: "Official Proportions and the Normalized Canvas", paragraphs: [
      `The ${k} is commonly specified at a 2:3 height-to-length ratio, with three equal stripes. Vexle uses its shared 300×180, or 3:5, canvas so every country works through the same interaction and scoring frame. Inside that normalization, each stripe is 60 pixels high and both boundaries remain horizontal. The difference in outside ratio is disclosed rather than hidden: the game is a visual-memory exercise, not a government manufacturing drawing. Current Sierra Leonean law and protocol should control official physical dimensions, colour standards, and ceremonial use.`,
      `Do not leave side margins in an effort to recreate a narrower official ${k} rectangle. Fill the complete practice frame and preserve the equal internal thirds used by the model.`
    ], bullets: [] },
    { id: "memory", heading: "Use a Green Land, White Peace, Blue Harbour Cue", paragraphs: [
      `Remember the ${k} with “land, peace, harbour” moving downward. Green suggests the country’s land and agriculture, white supplies the middle pause, and blue anchors the image with Freetown’s harbour association. This cue follows widely reported official symbolism and, more importantly for drawing, fixes physical order. Tap three equal points down the hoist edge while repeating G-W-B. Compare Gabon, which uses green-yellow-blue: Sierra Leone replaces yellow with a broad white centre. Compare The Gambia, which uses narrow white fimbriations and a dark central blue rather than equal thirds.`,
      `A successful memory combines the starting green with the equal-band rule. Remembering only the palette leaves enough ambiguity to produce several unrelated West African designs.`
    ], bullets: [] },
    { id: "steps", heading: "Draw Three Clean Full-Width Fields", paragraphs: [
      `Mark the ${k} canvas at one third and two thirds of its height on both vertical edges. Connect matching marks with straight horizontal guides. Fill the upper area green, leave or paint the centre white, and fill the bottom blue. Rectangular fills prevent ragged boundaries; when using a brush, work parallel to the guides and close any pale seams. Check all four corners and compare the heights at the hoist and fly. A line that drifts several pixels creates a wedge large enough to affect both neighbouring colours.`,
      `Finish the national tricolour without adding an emblem. At small size it should read as three balanced fields, with the white centre as substantial as either coloured band.`
    ], bullets: ["Place both equal-third guides before filling colour.", "Read green, white, blue from top to bottom.", "Keep every band full width and free of symbols."] },
    { id: "mistakes", heading: "Common Sierra Leone Flag Drawing Mistakes", paragraphs: [
      `The largest ${k} errors are placing blue above green, using vertical stripes, or shrinking white into a divider. Gabon can interfere with memory and produce a yellow centre, while The Gambia can prompt narrow white borders around blue. Neither belongs here. Some drawings add Sierra Leone’s coat of arms or a lion, but the national tricolour is plain. Avoid turquoise that collapses the difference between green and blue, grey white, gradients, and outside borders. Correct order, equal area, and horizontal direction first; those changes affect broader regions than subtle hue adjustment.`,
      `If the ${k} seems nearly correct, examine the centre at both ends. Freehand overlap may make white one third at the hoist but noticeably smaller at the fly.`
    ], bullets: [] },
    { id: "history", heading: "A Flag Adopted for Independence", paragraphs: [
      `The modern ${k} was adopted on 27 April 1961, the date Sierra Leone became independent. Its clean tricolour replaced colonial ensign imagery with a design that could stand on its own without a canton or badge. The colour meanings commonly published by Sierra Leonean institutions connect the flag with agriculture and mountains, unity and justice, and the harbour and peace. The country’s coat of arms uses related themes, but it remains a separate symbol. For drawing, independence history explains the absence of British colonial elements and why the three equal fields should not receive an added shield.`,
      `The ${k} has remained visually stable through major political changes. That continuity makes exact green-white-blue order more useful than attempting to infer the design from a changing government emblem.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Sierra Leone Flag", paragraphs: [
      `Vexle compares a submitted ${k} with a structured three-region model on the normalized 300×180 canvas. Reversing top and bottom changes two thirds of the image, a shifted boundary changes a long strip, and an incorrect centre colour affects the entire middle. The score is a consistent practice measure, not certification of official fabric or legal display. Read the reveal from top to bottom, locate the first divergent action, and use the fixed-country retry after selecting one correction.`,
      `The ${k} article’s editorial analytics exclude the bitmap, score, result identifier, session, and player account. The guide explains visual feedback without exposing private game output.`
    ], bullets: [] },
  ],
  faqHeading: "Sierra Leone Flag Drawing Questions",
  faqs: [
    { question: "What is the stripe order?", answer: `The ${k} is green on top, white in the middle, and blue on the bottom. All three stripes are horizontal, full width, and equal in height.` },
    { question: "Does the national flag contain an emblem?", answer: `No. The current ${k} is a plain green-white-blue tricolour. Sierra Leone has a separate coat of arms, but it is not placed in the centre of this national flag model.` },
    { question: "How is Sierra Leone different from Gabon?", answer: `The ${k} uses a white middle band, while Gabon uses yellow between green and blue. Both have equal horizontal thirds, so the centre colour is the quickest distinction.` },
  ],
  relatedHeading: "Compare Green-First African Tricolours",
  relatedIntro: "Continue with Gabon for a yellow centre, The Gambia for bordered unequal stripes, or Ghana for red-yellow-green bands with a black star.",
  relatedSlugs: ["gabon", "the-gambia", "ghana"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Adoption context and national-symbol descriptions were checked against Sierra Leonean public institutions and a country reference.",
  sources: [
    { title: "Constitution of Sierra Leone", publisher: "Parliament of Sierra Leone", url: "https://parliament.gov.sl/constitution-of-sierra-leone.html", tier: "primary" },
    { title: "Sierra Leone country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/sierra-leone/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry Green, White, Then Blue", body: `Draw the ${k} again with two measured guides. Give green, white, and blue equal full-width fields, inspect every corner, and reveal only after the centre is a complete third.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
