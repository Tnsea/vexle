import { defineCountryFlagPage } from "./schema";

const k = "Senegal flag";

export const senegalFlagPage = defineCountryFlagPage({
  slug: "senegal", code: "sn", country: "Senegal", primaryKeyword: k,
  secondaryKeywords: ["Senegalese flag drawing", "green yellow red vertical flag", "Senegal flag proportions", "green star flag", "draw Senegal online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Green Star and Proportions`,
    description: `Draw the ${k} from memory and learn its green-yellow-red vertical fields, central green star, official proportions, history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Senegal Flag Drawing Practice and Green Star Guide",
    ogDescription: "Try a locked Senegalese exercise, then study equal vertical bands, central star placement, 1960 history, Pan-African colours, mistakes, and scoring.",
  },
  heroDek: `The ${k} arranges green, yellow, and red as equal vertical fields and places a green five-pointed star at the exact centre of the yellow panel. It can be confused with plain tricolours or Ghana’s horizontal Black Star design, so orientation and emblem colour must be recalled together. Draw first, then use the construction, history, and centre-placement checks below to improve one focused retry.`,
  practiceHeading: "Start the Senegal Green-Star Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing an answer. Build equal green, yellow, and red vertical thirds, mark the centre, and add one upright green star inside yellow.`,
    `The ${k} rewards a broad-to-fine sequence. Compare column widths and left-to-right order before star scale, then Retry Senegal after choosing one geometry or emblem correction.`,
  ],
  sections: [
    { id: "exercise", heading: "Test Orientation, Order, and Emblem Together", paragraphs: [
      `State the ${k} as two tasks before drawing: green-yellow-red vertical thirds and one centred green star. Work without an external image and reveal after the emblem is complete. Diagnose the first mismatch. Horizontal bands indicate Ghana interference, red at the hoist indicates reversal, and a black star indicates emblem-colour confusion. Preserve correct columns while adjusting the star, or preserve a good star while moving one boundary. The fixed-country retry keeps the problem constant and makes the next percentage evidence for a specific correction rather than a new guess.`,
      `The ${k} should remain identifiable at small size. Establish the green hoist before any other decision so the tricolour does not become Guinea’s red-yellow-green order.`
    ], bullets: [] },
    { id: "structure", heading: "Green, Yellow, Red, and a Green Star", paragraphs: [
      `The ${k} uses three equal vertical bands: green nearest the hoist, yellow in the centre, and red at the fly. A single green upright five-pointed star sits at the geometric centre of the yellow band. No circle, crescent, text, coat of arms, second star, or border appears. Official explanations connect the Pan-African colours with hope and faith, natural wealth, and sacrifice or determination, while the star carries ideas of unity and openness. The visible rule remains precise: green appears twice, once as the hoist field and once as the central emblem.`,
      `On the ${k}, yellow must remain visible around every star point. The emblem is not large enough to touch green or red and does not sit above the vertical midpoint.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 2:3 Format and Vexle Normalization", paragraphs: [
      `The standard ${k} uses a 2:3 height-to-length ratio, with three equal vertical fields. Vexle retains its shared 300×180, or 3:5, scoring frame. Inside that normalization, the columns each measure 100 pixels and the star centre sits at 150,90. The structured model preserves the upright green five-point form and balanced scale, but it is a learning representation rather than a manufacturing template. Senegalese authorities should guide exact physical dimensions, colour values, star construction, and protocol.`,
      `Do not inset a narrower 2:3 ${k} rectangle inside the canvas. Fill the shared frame and protect equal columns plus exact centre placement, the relationships that transfer across formats.`
    ], bullets: [] },
    { id: "memory", heading: "Remember Green at Both the Gate and Centre", paragraphs: [
      `Use “green gate, yellow hall, red exit” to remember the columns of the ${k}, then place a green star in the yellow hall. The repeated green links the hoist field to the emblem. Sweep from left to right while saying G-Y-R, then mark the canvas centre. To distinguish Ghana, rotate consciously: Ghana uses horizontal red-yellow-green fields and a black star. To distinguish Guinea, note that Guinea begins red and has no star. These comparisons attach orientation and emblem colour to the country rather than to a generic Pan-African palette.`,
      `A complete ${k} memory includes one point facing upward. Rotating the star or adding companions makes the central symbol less stable even if its colour remains correct.`
    ], bullets: [] },
    { id: "steps", heading: "Draw Equal Columns Before the Green Star", paragraphs: [
      `Mark x=100 and x=200 on the ${k} canvas. Fill the left third green, the centre yellow, and the right third red. Mark 150,90, then draw an upright green five-pointed star around that point. Use equal outer radii and a smaller inner radius to keep the silhouette crisp. Leave yellow space above, below, and beside every point. Check that both vertical boundaries remain straight and that the star’s visual centre, not just its bounding box, aligns with the canvas centre.`,
      `Finish the ${k} by checking all four corners: both hoist corners green and both fly corners red. Correct column geometry before refining the star’s inner angles.`
    ], bullets: ["Place vertical guides at x=100 and x=200.", "Anchor one upright green star at 150,90.", "Keep yellow space around the complete emblem."] },
    { id: "mistakes", heading: "Common Senegal Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} mistakes are turning the fields horizontal, reversing green and red, or making the star black like Ghana’s. Other drawings omit the star, centre it too high, rotate it, or enlarge it until points cross into neighbouring columns. Players may also begin red and create Guinea’s plain tricolour. Do not add a crescent, coat of arms, or text. Correct orientation, left-to-right order, and equal widths first, then star colour, centre, scale, and point shape. Broad geometry influences more of the comparison than one small inner angle.`,
      `If the ${k} looks close, compare yellow margins around the emblem. Unequal left and right space reveals horizontal drift even when the star appears centred within the full canvas by eye.`
    ], bullets: [] },
    { id: "history", heading: "From the Mali Federation to Senegalese Independence", paragraphs: [
      `Before full independence, Senegal and French Sudan formed the Mali Federation, whose flag used green-yellow-red vertical fields with a black kanaga figure in the centre. When the federation dissolved in 1960, Senegal retained the Pan-African tricolour and replaced the central figure with a green star, creating the modern ${k}. The design linked the new republic with wider African unity while establishing a distinct emblem. Its vertical orientation also maintained a visual relationship with francophone tricolour traditions without copying the French palette.`,
      `For memory practice, the ${k} history offers a clear edit: preserve green-yellow-red columns, remove the black federation figure, and place one green star in the centre.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Senegal Flag", paragraphs: [
      `Vexle compares a submitted ${k} with three structured vertical fields and a fixed central star on the normalized 300×180 surface. Reversing outer colours affects two thirds, making horizontal bands changes broad geometry, and a displaced emblem creates differences on opposing sides. The percentage is visual-memory feedback, not certification of an official physical 2:3 flag. Review the reveal from columns to centre, identify the first divergent layer, and retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The page explains private comparison output without collecting it as content data.`
    ], bullets: [] },
  ],
  faqHeading: "Senegal Flag Drawing Questions",
  faqs: [
    { question: "What colour is Senegal’s central star?", answer: `The five-pointed star on the ${k} is green. It sits upright at the exact centre of the yellow vertical band with clear yellow space around every point.` },
    { question: "What is the left-to-right colour order?", answer: `From hoist to fly, the ${k} uses green, yellow, and red equal vertical thirds. The green star appears in the centre of the yellow field.` },
    { question: "How is Senegal different from Ghana?", answer: `The ${k} has vertical green-yellow-red columns and a green star. Ghana has horizontal red-yellow-green bands and a black star, so both orientation and emblem colour differ.` },
  ],
  relatedHeading: "Compare Pan-African Emblem Flags",
  relatedIntro: "Continue with Ghana for a horizontal Black Star design, Côte d’Ivoire for a plain vertical tricolour, or Colombia for unequal horizontal bands without an emblem.",
  relatedSlugs: ["ghana", "cote-divoire", "colombia"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Construction, emblem meaning, and independence history were checked against Senegalese institutional and comparative sources.",
  sources: [
    { title: "The flag and motto of Senegal", publisher: "Presidency of the Republic of Senegal", url: "https://www.presidence.sn/en/presidence/le-drapeau-et-la-devise-du-senegal/", tier: "primary" },
    { title: "Senegal country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/senegal/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With Green at the Hoist and Centre", body: `Draw the ${k} again as equal green-yellow-red columns, mark 150,90, and place one upright green star with clear yellow space around every point.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
