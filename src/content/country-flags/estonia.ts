import { defineCountryFlagPage } from "./schema";

const k = "Estonia flag";

export const estoniaFlagPage = defineCountryFlagPage({
  slug: "estonia", code: "ee", country: "Estonia", primaryKeyword: k,
  secondaryKeywords: ["Estonian flag drawing", "blue black white flag", "Estonia flag proportions", "sinimustvalge", "draw Estonia online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Colours and Proportions`,
    description: `Draw the ${k} from memory and learn its blue-black-white horizontal order, official 7:11 proportions, history, common errors, memory cues, and scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Estonian Flag Drawing Practice and Sinimustvalge Guide",
    ogDescription: "Try a locked Estonian tricolour exercise, then study blue-black-white bands, dimensions, student origins, memory methods, mistakes, and scoring.",
  },
  heroDek: `The ${k}, known in Estonian as sinimustvalge, places blue above black above white in three equal horizontal fields. The dark centre and bright base reverse many ordinary landscape expectations, making the design a sharp recall test. Draw it before opening a reference, then use the official construction, historical story, and look-alike checks below to refine a second attempt.`,
  practiceHeading: "Start the Estonian Flag Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s hidden-reference 300×180 canvas. Split the height into equal thirds, set blue at the top, black across the centre, and white at the bottom. Complete all three full-width regions before revealing the answer.`,
    `The ${k} has no emblem to conceal a spacing mistake. Inspect both boundaries, band order, and black coverage before fine colour differences. After comparison, Retry Estonia repeats the same target so a correction to sequence or geometry can be measured directly.`,
  ],
  sections: [
    { id: "exercise", heading: "Use the First Attempt as a Retrieval Baseline", paragraphs: [
      `Begin the ${k} round by predicting the design in words: blue, black, white; horizontal; equal thirds; no badge. Draw without a reference and reveal only after every edge is covered. Then diagnose the result rule by rule. White in the centre is an order failure, a narrow black region is a division failure, and a tilted line is an execution failure. Those categories require different corrections. Keep the country fixed, preserve successful choices, and change the first failed action on the retry. The new percentage becomes useful evidence when it follows a named adjustment rather than random repainting.`,
      `Because the ${k} includes a black middle field, make sure it is deliberately filled. A weak grey wash can leave the region looking unfinished and distort perceived spacing even if the guides are correct.`
    ], bullets: [] },
    { id: "structure", heading: "Blue, Black, and White From Top to Bottom", paragraphs: [
      `The ${k} is a horizontal tricolour of blue, black, and white in equal stripes. Estonia’s Flag Act defines the order and specifies the standard shades and dimensions. Blue reaches the upper edge, black occupies the complete central third, and white reaches the lower edge. The ordinary national design has no cross, stars, shield, text, or outline. In Estonian, the compact word sinimustvalge literally joins the three colour names, which makes a useful authoritative order cue. White must be treated as a fully bounded stripe, not as empty space left after painting blue and black.`,
      `On the ${k}, black creates strong visual weight. Measure it rather than narrowing it to make the composition seem balanced; all three bands have equal geometric height even if their apparent weight differs.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 7:11 Dimensions and Vexle Normalization", paragraphs: [
      `The Estonian Flag Act gives the standard ${k} dimensions as 105 by 165 centimetres, a 7:11 height-to-length ratio, and divides the height into three equal bands. Vexle keeps the shared 300×180 frame, or 3:5, used throughout Draw. In this normalized practice representation, each stripe is 60 pixels high. The outside ratio therefore differs slightly while the defining internal equality remains intact. Use official law and government guidance for production, colour references, and protocol; use Vexle to train order, spacing, and recall on a consistent interactive surface.`,
      `Do not insert side margins to simulate the official ${k} rectangle. The game model fills its complete canvas and makes the normalization explicit so comparisons remain consistent with saved results.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Sky, Dark Earth, and Snow", paragraphs: [
      `A traditional visual mnemonic for the ${k} sees blue sky above dark forest or soil, with white snow below. It maps naturally onto the top-middle-bottom sequence and explains why white sits at the base rather than between the darker colours. The image is a memory aid, not a substitute for the legal definition or the many cultural meanings Estonians attach to the palette. Say the Estonian compound sinimustvalge or the English sequence once while pointing downward. Pairing language with motion strengthens the order without adding detail that the flag does not contain.`,
      `To keep the ${k} separate from Botswana, remember that Estonia uses three broad equal fields, while Botswana places a narrow black band edged in white across a light blue field.`
    ], bullets: [] },
    { id: "steps", heading: "Draw the Dark Centre With Exact Boundaries", paragraphs: [
      `Mark one third and two thirds down both vertical edges before colouring the ${k}. Fill the upper rectangle blue and the middle rectangle black, leaving or painting the lower rectangle white. Use full-width shapes if possible. When working with a brush, close small gaps beside the black band because pale seams are conspicuous against it. Check that the two guide lines remain level from hoist to fly and that black does not bleed downward into white. At thumbnail scale the image should read as three equally weighted layers, even though the centre appears visually heavier.`,
      `Finish the ${k} with a corner audit: both top corners blue, both bottom corners white, and no border around the outside. The black region touches only the two side edges, not the top or bottom.`
    ], bullets: ["Place equal-third guides before choosing a fill tool.", "Keep the central black stripe fully opaque and full width.", "Leave the plain tricolour free of symbols and outlines."] },
    { id: "mistakes", heading: "Common Estonian Flag Drawing Mistakes", paragraphs: [
      `The most disruptive ${k} errors are putting white in the middle, moving black to the bottom, or rotating the stripes vertically. Some drawings use cyan instead of the official blue family, reduce black to a thin divider, or add Nordic-cross geometry because Estonia is geographically northern. The national flag remains an equal horizontal tricolour. Another error is treating the white lower third as transparency, which can reveal a cream page background or stray marks. Correct sequence, orientation, and equal area before judging a close blue shade. Those structural choices affect larger regions and carry more diagnostic value in the comparison.`,
      `If the ${k} seems top-heavy, do not compensate by shrinking black. Use measured thirds and allow the high contrast to create its characteristic visual rhythm.`
    ], bullets: [] },
    { id: "history", heading: "Student Origins, Suppression, and Restoration", paragraphs: [
      `The blue-black-white tricolour first became prominent through the Estonian Students’ Society in the 1880s, and the surviving historic flag is closely associated with Otepää. The colours grew into a national symbol and were adopted for the independent Republic of Estonia in 1918. Soviet occupation prohibited the ${k} in official public life, while the tricolour remained an emblem of continuity for Estonians at home and abroad. It reappeared publicly during the late-1980s national awakening and was restored as the state flag before independence was fully re-established. That history makes the exact three-colour order culturally significant and explains why no added emblem is needed.`,
      `Official Estonia flag days and the Flag Act continue to govern use. The practice page focuses on construction while linking history to observable design rather than inventing new symbolic claims.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Estonia Flag", paragraphs: [
      `Vexle compares the submitted ${k} with a structured model of three equal colour regions. A moved boundary changes a full-width strip, a reordered palette changes broad thirds, and incomplete black coverage produces high-contrast differences. The shared 300×180 frame supports consistent game results but does not certify a physical flag’s legal ratio, textile, or colour values. Read the reveal from blue through black to white, locate the earliest divergence in replay, and retry the fixed prompt after choosing one correction.`,
      `The ${k} guide’s editorial analytics exclude the drawing, score, result ID, session, and player account. Visual comparison remains in the game experience rather than being exposed through page-content tracking.`
    ], bullets: [] },
  ],
  faqHeading: "Estonia Flag Drawing Questions",
  faqs: [
    { question: "What does sinimustvalge mean?", answer: `Sinimustvalge joins the Estonian words for blue, black, and white, the exact top-to-bottom order of the ${k}. It is a concise memory cue for the three equal horizontal fields.` },
    { question: "What is the official Estonian ratio?", answer: `The standard ${k} is 105 by 165 centimetres, equivalent to 7:11. Vexle uses its common 300×180 frame but retains three equal 60-pixel bands for practice.` },
    { question: "Does Estonia use a Nordic cross?", answer: `No. The current national ${k} is the blue-black-white horizontal tricolour. Nordic-cross proposals have existed in discussion, but they are not the official design used in this exercise.` },
  ],
  relatedHeading: "Continue With Northern Colour Systems",
  relatedIntro: "Compare Finland and Sweden for Nordic crosses, or Botswana for another blue-black-white design whose narrow bordered centre demands different proportions.",
  relatedSlugs: ["finland", "sweden", "botswana"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Dimensions, legal construction, and historical context were checked against Estonia’s Government Office and statutory materials.",
  sources: [
    { title: "Estonian Flag Day and the story of the flag", publisher: "Government Office of Estonia", url: "https://www.riigikantselei.ee/en/el140", tier: "primary" },
    { title: "State Gazette: Estonian Flag Act", publisher: "Riigi Teataja", url: "https://www.riigiteataja.ee/en/eli/ee/518012016001/consolide/current", tier: "primary" },
  ],
  finalCta: { heading: "Retry Blue, Black, Then White", body: `Draw the ${k} again with two level one-third guides. Make the centre fully black, preserve the white lower field, and verify the blue top before revealing the new comparison.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
