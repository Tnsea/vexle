import { defineCountryFlagPage } from "./schema";

const k = "The Gambia flag";

export const theGambiaFlagPage = defineCountryFlagPage({
  slug: "the-gambia", code: "gm", country: "The Gambia", primaryKeyword: k,
  secondaryKeywords: ["Gambian flag drawing", "red blue green flag", "The Gambia flag proportions", "white bordered blue stripe", "draw Gambia online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Bordered Bands and Proportions`,
    description: `Draw ${k} from memory and learn its red, white-bordered blue, and green weighted bands, official proportions, history, errors, and Vexle scoring.`,
    h1: `Draw ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Gambian Flag Drawing Practice and Bordered-Stripe Guide",
    ogDescription: "Try a locked Gambian exercise, then study red-blue-green fields, white fimbriations, 6:1:4:1:6 weights, river symbolism, and scoring.",
  },
  heroDek: `${k} places a dark blue central stripe between two narrow white lines, with a large red field above and a matching green field below. Its five visible regions are weighted 6:1:4:1:6 rather than equally divided. Draw the structure from memory first, then use the river symbolism, pixel construction, and comparison with Botswana below to correct one focused retry.`,
  practiceHeading: "Start the Gambian Bordered-Stripe Practice",
  practiceIntro: [
    `Reconstruct ${k} on Vexle’s blank 300×180 surface before viewing an answer. Divide the height into eighteen units and assign six red, one white, four blue, one white, and six green units from top to bottom.`,
    `${k} depends on a centred white-blue-white group between broad unequal colours. Compare the two outer fields and both white borders as pairs, then Retry The Gambia after choosing one precise correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Use the Central River Group as One Memory Object", paragraphs: [
      `State ${k} construction before drawing: broad red, thin white, medium blue, thin white, broad green. Reveal only after all five regions reach both side edges. A blue stripe touching red indicates a missing border, equal fifths indicate proportion loss, and swapped outer colours indicate sequence failure. Preserve correct fields on retry and change only the earliest failed action. Treating the white-blue-white centre as one layered object reduces five independent guesses to three decisions: upper field, river group, and lower field.`,
      `This ${k} design rewards counting before painting. Eighteen equal units sound detailed, but the symmetric six-one-four-one-six pattern is easier to retain than five estimated heights.`
    ], bullets: [] },
    { id: "structure", heading: "Red, White, Blue, White, and Green", paragraphs: [
      `${k} has a red upper field, a central blue stripe bordered above and below by narrow white lines, and a green lower field. The official pattern is plain: no lion, palm tree, stars, map, coat of arms, text, or outside border. Published explanations connect red with the sun and savanna, blue with the Gambia River, green with forests and agriculture, and white with unity and peace. The broad outer fields match in height even though their colours differ.`,
      `On ${k}, the two white stripes are true fimbriations, not accidental gaps. They prevent blue from touching either red or green and remain continuous across the full width.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Format and 6:1:4:1:6 Weights", paragraphs: [
      `The standard ${k} uses a 2:3 height-to-length ratio and internal stripe weights commonly expressed as 6:1:4:1:6. Vexle normalizes the outer surface to 300×180, or 3:5, while preserving those weights exactly. Eighteen total units make each unit 10 pixels: 60 red, 10 white, 40 blue, 10 white, and 60 green. This game model is a transparent learning translation, not a manufacturing specification. Government sources should control official physical dimensions, colours, materials, and protocol.`,
      `Do not inset a narrower ${k} rectangle inside Vexle. Fill the shared frame and protect the weighted internal pattern, which provides the strongest identity cue.`
    ], bullets: [] },
    { id: "memory", heading: "Remember the River Between Sun and Land", paragraphs: [
      `Use “sun, river, land” to recall ${k}: red above, blue through the centre, green below. Add “white banks” to place the two narrow borders around the river. Count six-one-four-one-six down the hoist. This mnemonic follows established national explanations and also encodes geometry. To distinguish Botswana, note that Botswana remains mostly light blue and centres black with white borders; the Gambian design uses broad red and green fields around a dark blue river.`,
      `A complete ${k} memory includes both white lines. Omitting one destroys symmetry and lets the central river touch a neighbouring region, which the official arrangement avoids.`
    ], bullets: [] },
    { id: "steps", heading: "Construct the River and Banks From the Centre", paragraphs: [
      `For ${k}, mark y=60, 70, 110, and 120 on the 180-pixel canvas. Fill red above y=60 and green below y=120. Place the blue centre from y=70 to y=110, leaving 10-pixel white lines on both sides. Full-width rectangles keep all four boundaries parallel. Check that the centre of the blue region aligns with y=90 and that the red and green fields each measure 60 pixels. Remove pale seams without covering either white line.`,
      `Finish by viewing the composition at thumbnail scale. The central group should read clearly as white-blue-white, while the broad red and green remain balanced.`
    ], bullets: ["Use 10-pixel construction units on the Vexle height.", "Keep the blue stripe 40 pixels high and exactly centred.", "Protect matching 10-pixel white borders above and below."] },
    { id: "mistakes", heading: "Common Gambian Flag Drawing Mistakes", paragraphs: [
      `Common ${k} errors include making all five stripes equal, shrinking blue to the same height as white, or letting blue touch red or green. Players sometimes reverse the broad outer colours, use light Botswana-style blue as the field, or add a national emblem. The plain national design contains none. Another subtle error gives red and green different heights because the centre group was placed by eye. Correct the 6:1:4:1:6 geometry before fine hue changes; four moved boundaries create broader differences than a small colour adjustment.`,
      `When the comparison is close, inspect each white line along the entire width. Brush overlap can erase a border at one edge even if it remains visible near the centre.`
    ], bullets: [] },
    { id: "history", heading: "A Distinct Design for 1965 Independence", paragraphs: [
      `The modern ${k} was adopted when The Gambia became independent on 18 February 1965. It replaced British colonial ensign imagery with a design not based on a political party, helping it endure later constitutional and governmental changes. The blue centre’s river association is especially apt because the country closely follows both banks of the Gambia River. Red, green, and white broaden the environmental and civic symbolism without adding an emblem. The result remained in use through the republican transition and subsequent political periods.`,
      `For drawing memory, the history explains why the river occupies the exact centre and why thin white banks separate it from sun-like red and land-like green. The continuity also makes the flag a useful study in stable civic design: governments changed, yet the balanced river-and-banks construction did not require a partisan badge or revised emblem.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Gambian Bands", paragraphs: [
      `Vexle compares ${k} drawings with five weighted structured regions on the normalized 300×180 surface. Equalizing the stripes moves all four boundaries, deleting a white border affects a full-width line, and shifting the centre makes the outer fields unequal. The percentage is visual-memory feedback, not certification of an official physical 2:3 flag. Review the reveal from the river outward, identify the first wrong layer, and retry after selecting one correction.`,
      `Editorial analytics for this guide exclude the bitmap, score, result identifier, session, and player account. The article explains private comparison output without collecting it as content telemetry.`
    ], bullets: [] },
  ],
  faqHeading: "The Gambia Flag Drawing Questions",
  faqs: [
    { question: "Are the five visible stripes equal?", answer: `No. ${k} uses 6:1:4:1:6 weights. On Vexle that becomes 60 pixels red, 10 white, 40 blue, 10 white, and 60 green.` },
    { question: "What does the blue centre represent?", answer: `The blue stripe on ${k} represents the Gambia River. Its two white borders are commonly associated with unity and peace and visually separate the river from red and green.` },
    { question: "How is it different from Botswana?", answer: `${k} has broad red and green outer fields around a blue centre with white borders. Botswana is mostly light blue and centres a black stripe bordered in white.` },
  ],
  relatedHeading: "Compare White-Bordered Centre Stripes",
  relatedIntro: "Continue with Botswana for black on a light-blue field, Sierra Leone for equal green-white-blue thirds, or Gabon for equal green-yellow-blue fields.",
  relatedSlugs: ["botswana", "sierra-leone", "gabon"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "National construction, river symbolism, and independence context were checked against Gambian public and comparative reference material.",
  sources: [
    { title: "Constitution of the Republic of The Gambia", publisher: "National Assembly of The Gambia", url: "https://assembly.gm/constitution/", tier: "primary" },
    { title: "The Gambia country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/gambia-the/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With White Riverbanks", body: `Draw ${k} again using 60-10-40-10-60 pixel fields. Centre the blue river, protect both white banks, and compare the broad red and green fields before reveal.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
