import { defineCountryFlagPage } from "./schema";

const k = "Ghana flag";

export const ghanaFlagPage = defineCountryFlagPage({
  slug: "ghana", code: "gh", country: "Ghana", primaryKeyword: k,
  secondaryKeywords: ["Ghanaian flag drawing", "Black Star of Africa", "Ghana flag proportions", "red yellow green flag", "draw Ghana online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Black Star and Proportions`,
    description: `Draw the ${k} from memory and learn its red-yellow-green bands, central Black Star, official proportions, independence history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Ghana Flag Drawing Practice and Black Star Guide",
    ogDescription: "Try a locked Ghanaian exercise, then study equal Pan-African bands, central star placement, 1957 history, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k} combines three equal horizontal Pan-African bands—red, yellow, and green—with a single black five-pointed star at the exact centre. The star’s contrast makes placement and scale immediately visible, while the broad fields demand strict order. Draw first, then use the official symbolism, independence history, and centre-first emblem method below to refine a focused retry.`,
  practiceHeading: "Start the Ghana Black Star Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing an answer. Build equal red, yellow, and green thirds, mark the centre, and add one upright black five-pointed star inside the yellow field.`,
    `The ${k} rewards a layered workflow. Compare band equality before star size and point shape, then Retry Ghana after choosing one geometry or emblem decision to correct.`,
  ],
  sections: [
    { id: "exercise", heading: "Separate the Tricolour From the Star", paragraphs: [
      `State the ${k} as two linked tasks: red-yellow-green equal thirds and one centred black star. Draw the large fields first and reveal only after the emblem is complete. Classify differences. Green above red is a sequence error, a narrow yellow centre is a grid error, and an off-centre star is an emblem-placement error. Preserve correct regions during the fixed-country retry and change the earliest failed action. This keeps intricate attention on the star from hiding a broad band mistake and gives the next score a clear learning cause.`,
      `The ${k} should read correctly at thumbnail scale. If the star becomes a dot or touches a boundary, its size has drifted even when the five points are carefully drawn.`
    ], bullets: [] },
    { id: "structure", heading: "Red, Yellow, Green, and One Black Star", paragraphs: [
      `The ${k} contains three equal horizontal stripes: red above yellow above green. A black upright five-pointed star sits at the exact centre of the yellow band. No second star, circle, coat of arms, text, border, or canton appears. Government explanations connect red with those who worked and died for independence, gold with mineral wealth, green with forests and natural resources, and the Black Star with African emancipation and unity. Those meanings create a strong independence narrative while the visible construction remains a clean tricolour plus one emblem.`,
      `On the ${k}, yellow must remain visible around all five star points. The emblem does not touch the red or green fields and is not enclosed by a disc.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Format and Vexle Normalization", paragraphs: [
      `The standard ${k} uses a 2:3 height-to-length ratio, with three equal stripes and a centred star. Vexle retains its shared 300×180, or 3:5, scoring frame. Within that normalization, each band measures 60 pixels and the star centre sits at 150,90. The structured model preserves the emblem’s upright five-point form and central scale, but it is a learning representation rather than a manufacturing standard. Ghanaian authorities should control exact physical dimensions, colour values, star geometry, and protocol.`,
      `Do not inset a 2:3 ${k} inside the game canvas. Fill the complete surface and preserve equal thirds plus exact centre placement, the relationships that transfer across formats.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Sacrifice, Gold, Growth, and Freedom", paragraphs: [
      `Use “sacrifice, gold, growth” to recall the red-yellow-green order of the ${k}, then place the Black Star of African freedom in the golden centre. Tap three equal positions down the hoist and mark the canvas centre mentally. To distinguish Senegal, note that Senegal turns the tricolour vertical and uses a green star. To distinguish Guinea, remember that Guinea also uses vertical red-yellow-green fields and no star. Ghana remains horizontal with black at the centre.`,
      `A complete ${k} memory includes a single upright star. Do not convert the emblem into several small stars, a naval compass, or a filled circle when drawing quickly.`
    ], bullets: [] },
    { id: "steps", heading: "Build Equal Bands Before the Black Star", paragraphs: [
      `Mark y=60 and y=120 on the ${k} canvas. Fill red above the first guide, yellow between them, and green below. Mark 150,90, then draw a black five-pointed star with one point facing upward. Use a star tool or construct five evenly spaced outer tips around a smaller inner radius. Keep the silhouette compact enough to leave yellow space above, below, and beside it. Check that the centre of the star, not merely its bounding box, aligns with the canvas centre.`,
      `Finish the ${k} by viewing the emblem against the complete tricolour. Correct band geometry before polishing point symmetry, because a detailed star cannot rescue an unequal yellow field.`
    ], bullets: ["Set equal 60-pixel bands before drawing the emblem.", "Anchor the star at 150,90 with one point upward.", "Leave yellow space around every black point."] },
    { id: "mistakes", heading: "Common Ghana Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} errors are reversing red and green, drawing vertical bands, or using a green Senegal-style star. Other drawings put the black star too high, rotate it, add multiple stars, or enlarge it until points cross into neighbouring bands. Yellow is sometimes narrowed because it appears bright. Do not add Ghana’s coat of arms or text. Correct orientation, order, and equal thirds first, then centre, star scale, and point shape. Those large decisions influence more of the comparison than a tiny asymmetry in one inner angle.`,
      `If the ${k} looks close, inspect yellow space around the star. Unequal gaps reveal horizontal or vertical drift more reliably than judging the black shape alone.`
    ], bullets: [] },
    { id: "history", heading: "Theodosia Okoh and the Black Star of Independence", paragraphs: [
      `The ${k} was designed by Ghanaian artist and educator Theodosia Salome Okoh and adopted for independence on 6 March 1957. Ghana became the first sub-Saharan African colony to gain independence in the wave of postwar decolonization, and its red-yellow-green palette influenced later Pan-African designs. The Black Star drew on Marcus Garvey’s Black Star Line and wider ideas of African freedom and unity. During the Union of African States, additional stars appeared, and a white middle band briefly replaced yellow under a later government, but the original design was restored in 1966.`,
      `For memory practice, the ${k} history explains both the central black emblem and why one star—not three—belongs on the current yellow band. It also anchors the star to independence rather than decoration.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Ghana Flag", paragraphs: [
      `Vexle compares a submitted ${k} with three structured fields and a fixed central star on the normalized 300×180 canvas. Reordered bands change broad thirds, a displaced star produces differences on opposite sides, and an oversized emblem invades the neighbouring colours. The percentage is visual-memory feedback, not certification of an official physical flag or star drawing. Review the reveal from bands to centre, identify the first divergent layer, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The page explains private comparison output without collecting it as content data.`
    ], bullets: [] },
  ],
  faqHeading: "Ghana Flag Drawing Questions",
  faqs: [
    { question: "What colour is the central star?", answer: `The single five-pointed star on the ${k} is black. It is centred in the yellow band with one point upward and visible yellow space around the complete silhouette.` },
    { question: "What is the stripe order?", answer: `The ${k} is red on top, yellow in the middle, and green on the bottom. All three horizontal fields are equal in height.` },
    { question: "How is Ghana different from Senegal?", answer: `The ${k} uses horizontal bands and a black star. Senegal uses vertical green-yellow-red fields and a green star in the yellow centre, so orientation and emblem colour both differ.` },
  ],
  relatedHeading: "Compare Pan-African Star Designs",
  relatedIntro: "Continue with Senegal for vertical fields and a green star, Colombia for unequal yellow-blue-red bands, or Lithuania for a plain equal warm-colour tricolour.",
  relatedSlugs: ["senegal", "colombia", "lithuania"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Design, national meaning, and independence history were checked against Ghanaian public material and comparative reference sources.",
  sources: [
    { title: "Government and national symbols", publisher: "Ghana High Commission, Canberra", url: "https://canberra.mfa.gov.gh/government/", tier: "primary" },
    { title: "Ghana country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/ghana/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With the Star on the Exact Centre", body: `Draw the ${k} again as equal red-yellow-green thirds, mark 150,90, and place one upright black star with clear yellow space around every point.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
