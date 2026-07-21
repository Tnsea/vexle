import { defineCountryFlagPage } from "./schema";

const k = "Luxembourg flag";

export const luxembourgFlagPage = defineCountryFlagPage({
  slug: "luxembourg", code: "lu", country: "Luxembourg", primaryKeyword: k,
  secondaryKeywords: ["Luxembourgish flag drawing", "red white light blue flag", "Luxembourg flag proportions", "rout waiss blo", "draw Luxembourg online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its red-white-light-blue order, official proportions, history, Netherlands comparison, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Luxembourg Flag Drawing Practice and Light-Blue Guide",
    ogDescription: "Try a locked Luxembourg tricolour exercise, then study equal bands, official dimensions, history, memory cues, Dutch differences, and scoring.",
  },
  heroDek: `The ${k} places red, white, and a distinctive light blue in three equal horizontal bands. Its order closely resembles the Netherlands, so accurate recall depends on noticing hue and the characteristically elongated official format rather than remembering only “red-white-blue.” Draw first, then use the construction, history, and direct look-alike comparison below to make the second attempt more discriminating.`,
  practiceHeading: "Start the Luxembourg Tricolour Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before any answer appears. Divide the height into thirds, fill red above white, and choose a clear light cyan-blue for the lower field. Extend all three regions from hoist to fly before revealing.`,
    `The ${k} exercise separates exact recognition from family resemblance. Compare band heights first, then judge whether the lower blue is too dark and Dutch-looking. Retry Luxembourg after naming one correction so the next score measures a deliberate change.`,
  ],
  sections: [
    { id: "exercise", heading: "Test More Than Red-White-Blue Familiarity", paragraphs: [
      `Before drawing the ${k}, predict four facts: horizontal direction, red-white-light-blue order, equal bands, and no emblem. Reveal only after those decisions are visible across the full frame. Diagnose the comparison in categories. A dark navy bottom stripe is a colour-identity error; an enlarged white centre is a spacing error; a reversed design is a sequence error. Keeping these labels separate prevents a generally recognizable tricolour from hiding a specific failure. The country remains fixed for the retry, so preserve correct geometry while lightening blue, or preserve correct blue while repairing one boundary.`,
      `The ${k} rewards a pause at the colour picker. Many people retrieve the Netherlands automatically because its pattern is globally familiar. Ask “light or dark?” before applying the lower field.`
    ], bullets: [] },
    { id: "structure", heading: "Red, White, and Light Blue in Equal Rows", paragraphs: [
      `The ${k} consists of three equal horizontal stripes: red on top, white in the middle, and light blue below. Luxembourg’s public information service describes the colours as red, white, and sky blue, often called rout-wäiss-blo in Luxembourgish. The ordinary national tricolour has no lion, crown, shield, stars, lettering, or dividing lines. Light blue reaches both bottom corners and is the key visual distinction from the deeper cobalt or ultramarine lower band of the Dutch flag. White is a full third rather than empty page background and must remain clean across the width.`,
      `Brightness can make the ${k} lower region appear larger than red even when both are equal. Measure band heights rather than compensating for that optical effect.`
    ], bullets: [] },
    { id: "ratio", heading: "Official Formats and Vexle’s Normalized Frame", paragraphs: [
      `Luxembourg legislation permits the ${k} in 1:2 or 3:5 proportions, while keeping the three horizontal fields equal. Vexle’s standard 300×180 frame is 3:5, so it matches one authorized outer format and divides neatly into three 60-pixel rows. That alignment makes construction straightforward but does not turn the game model into a manufacturing specification. Current Luxembourg law and government protocol should control exact colours, materials, and regulated display. For visual memory, the transferable facts are the equal thirds, red-white-light-blue order, and plain rectangular field.`,
      `Do not add margins to imitate the more elongated 1:2 ${k} option. Fill Vexle’s complete canvas and preserve the internal relationship used for scoring.`
    ], bullets: [] },
    { id: "memory", heading: "Remember the Sky-Blue Base", paragraphs: [
      `Use “red roof, white room, blue sky reflected below” as a positional cue for the ${k}. The unusual image places the pale blue at the base and emphasizes its lightness. More directly, rehearse “red-white-sky” while tapping three equal points down the hoist edge. The word “sky” prevents the bottom field from becoming Dutch navy. Keep the Netherlands comparison explicit: both flags share order and equal bands, but Luxembourg chooses a much lighter blue and may use a longer official format.`,
      `A second ${k} cue is the Luxembourgish colour phrase rout-wäiss-blo. Its three beats match the three rows and can be repeated before the first mark without introducing unofficial symbolism.`
    ], bullets: [] },
    { id: "steps", heading: "Draw the Lower Blue Only After Measuring", paragraphs: [
      `Mark one-third and two-third heights on both side edges of the ${k}. Connect the marks horizontally, fill the upper rectangle red, preserve or paint the centre white, and fill the bottom rectangle light cyan-blue. Use an opaque fill so the page background does not change white or blue. Check both lower corners to confirm the blue reaches the frame and compare its lightness with the red rather than with the white. Finish by measuring the boundaries at the hoist and fly; a line that drifts downward makes the bottom region unequal across the width.`,
      `At thumbnail size, the ${k} should feel airy at the bottom. If it reads like the Netherlands immediately, revisit blue saturation and value before changing otherwise accurate geometry.`
    ], bullets: ["Place two level guides at equal one-third intervals.", "Choose a distinctly light sky blue for the lower field.", "Leave the national tricolour free of lions and shields."] },
    { id: "mistakes", heading: "Common Luxembourg Flag Drawing Mistakes", paragraphs: [
      `The dominant ${k} mistake is using a dark Dutch blue. Other errors include swapping the top and bottom, turning the fields vertical, or making the bright white centre too narrow. Some drawings add the red lion from Luxembourg’s coat of arms or use the separate Red Lion maritime ensign, but neither belongs on the plain tricolour model. Avoid grey-white fields, gradients, thin outlines, and seams between rectangles. Correct the broad structure before tuning hue, but once geometry matches, treat the light lower colour as a central identity feature rather than a cosmetic variation.`,
      `When the ${k} comparison is close, sample blue from the model only after reveal and remember its relative lightness. Do not copy the answer during the hidden first round.`
    ], bullets: [] },
    { id: "history", heading: "National Colours and a Dutch Look-Alike", paragraphs: [
      `Red, white, and blue derive from Luxembourg’s historic coat of arms, which shows a red lion against blue and white bars. A horizontal tricolour appeared during the nineteenth century and became established as the ${k}, with modern legislation clarifying its colours and formats. Similarity to the Netherlands follows from the shared order, not from identical legal colour definitions. Luxembourg has also adopted a separate red-lion ensign for certain uses, but the tricolour remains a national flag. This history explains why a lion may appear in legitimate Luxembourg symbolism while still being absent from the exercise’s plain national design.`,
      `For memory practice, the heraldic source gives the ${k} colours context, while the legal sky-blue specification supplies the practical distinction players must reproduce.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Luxembourg Flag", paragraphs: [
      `Vexle compares a submitted ${k} with three equal structured regions on the common 300×180 canvas. Reversing order changes entire thirds, moving a boundary changes a long strip, and darkening the lower region creates differences across one third of the image. The score is visual-memory feedback, not government approval of an official colour sample or physical flag. Read the reveal from top to bottom, decide whether the key mismatch is geometry or blue identity, and retry the fixed country after choosing one correction.`,
      `Editorial analytics for the ${k} guide exclude the drawing, score, result ID, session, and player account. The look-alike explanation remains separate from private game output.`
    ], bullets: [] },
  ],
  faqHeading: "Luxembourg Flag Drawing Questions",
  faqs: [
    { question: "How is Luxembourg different from the Netherlands?", answer: `The ${k} uses a noticeably lighter sky-blue lower band. The Netherlands uses a darker blue. Both arrange red, white, and blue horizontally, so lower-field hue is the fastest distinction in a drawing.` },
    { question: "Are the three stripes equal?", answer: `Yes. The ${k} divides the height into three equal horizontal fields. On Vexle’s 180-pixel practice height, each stripe occupies 60 pixels.` },
    { question: "Should the red lion appear on this flag?", answer: `No. The plain ${k} is a red-white-light-blue tricolour. Luxembourg also uses heraldic lion imagery and a separate Red Lion ensign, but the structured national model in this exercise contains no emblem.` },
  ],
  relatedHeading: "Compare Close Red-White-Blue Designs",
  relatedIntro: "Continue with the Netherlands for the darker-blue look-alike, Russia for reversed white-blue-red order, or France for the same colour family arranged vertically.",
  relatedSlugs: ["netherlands", "russia", "france"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Colours, formats, and heraldic context were checked against Luxembourg’s official public information portal.",
  sources: [
    { title: "National symbols", publisher: "The Luxembourg Government", url: "https://luxembourg.public.lu/en/society-and-culture/political-system/national-symbols.html", tier: "primary" },
    { title: "Luxembourg country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/luxembourg/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With a Sky-Blue Lower Third", body: `Draw the ${k} again as equal red, white, and light-blue rows. Keep the guides level, make the lower field clearly paler than Dutch blue, and reveal only after all edges are complete.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
