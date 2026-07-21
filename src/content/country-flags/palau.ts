import { defineCountryFlagPage } from "./schema";

const k = "Palau flag";

export const palauFlagPage = defineCountryFlagPage({
  slug: "palau", code: "pw", country: "Palau", primaryKeyword: k,
  secondaryKeywords: ["Palauan flag drawing", "yellow moon blue flag", "Palau flag proportions", "off-centre disc flag", "draw Palau online"],
  wave: "wave-2", status: "published",
  metadata: {
    title: `${k.replace(" flag", " Flag")} Drawing Practice, Moon Placement and Proportions`,
    description: `Draw the ${k} from memory and learn its light-blue field, hoist-shifted yellow moon, official 5:8 proportions, history, errors, and Vexle scoring.`,
    h1: `Draw the ${k.replace(" flag", " Flag")} From Memory`,
    ogTitle: "Palau Flag Drawing Practice and Off-Centre Moon Guide",
    ogDescription: "Try a locked Palauan exercise, then study the light-blue field, yellow full moon, hoist offset, 5:8 frame, memory cues, mistakes, and scoring.",
  },
  heroDek: `The ${k} places a large golden-yellow full moon on a light blue field, but shifts the disc slightly toward the hoist instead of centring it geometrically. That quiet offset is the defining construction challenge. Draw the field and moon before revealing the target, then use the official ratio, cultural meaning, and placement checks below to refine size, roundness, and position on a focused retry.`,
  practiceHeading: "Start the Palauan Moon Practice",
  practiceIntro: [
    `Reconstruct the ${k} on Vexle’s blank 300×180 canvas before viewing an answer. Fill the frame light blue, then place one large yellow circle slightly left of the geometric centre and vertically centred.`,
    `The ${k} has only two colours, so moon diameter, roundness, and offset carry the result. Compare those features separately after reveal, then Retry Palau with one planned correction rather than moving the disc at random.`,
  ],
  sections: [
    { id: "exercise", heading: "Turn the Off-Centre Disc Into a Recall Test", paragraphs: [
      `State the ${k} as four predictions: light blue field, yellow full moon, vertical centre, slight hoist shift. Draw without a reference and reveal after the circle is complete. Diagnose the mismatch precisely. A white disc is a colour error, a geometric-centre disc is a placement error, and an oval is a shape-control error. Preserve correct diameter while moving position, or preserve position while correcting roundness. Because the country remains fixed, the retry tests a single hypothesis and makes the next similarity score easier to interpret.`,
      `The ${k} rewards subtle observation rather than intricate detail. The moon should feel balanced in the rectangle even though its mathematical centre sits left of the canvas midpoint.`
    ], bullets: [] },
    { id: "structure", heading: "Light Blue Field and a Golden Full Moon", paragraphs: [
      `The ${k} has a uniform light blue field and one large golden-yellow circular disc representing the full moon. The moon sits on the horizontal midline but is offset toward the hoist. No stars, rays, crescent cutout, face, outline, text, islands, or coat of arms appears. Palauan explanations connect blue with the ocean and the nation’s place within it, while the full moon represents a favorable time for important activities and ideas of tranquility, peace, and love. Those meanings support a calm two-shape composition.`,
      `On the ${k}, the disc is not the sun of Japan or Bangladesh. Its yellow colour, blue setting, and leftward shift must be remembered together rather than as a generic circle flag.`
    ], bullets: [] },
    { id: "ratio", heading: "Official 5:8 Format and Vexle’s Disc Model", paragraphs: [
      `The official ${k} uses a 5:8 height-to-length ratio. Vexle’s 300×180 frame is 3:5, a closely related but normalized format used across Draw. The structured model places the moon on the vertical centre line and slightly hoistward of the horizontal midpoint, with a radius sized to remain surrounded by ample blue. The game representation supports consistent scoring and visual memory; official Palauan law and government artwork should guide physical manufacture, exact dimensions, colours, and protocol.`,
      `Do not add side margins to recreate a separate 5:8 rectangle. Fill the complete Vexle surface and judge the relative offset and surrounding negative space disclosed by the model.`
    ], bullets: [] },
    { id: "memory", heading: "Remember a Moon Rising From the Hoist", paragraphs: [
      `Use “moon rises from the staff side” to remember the ${k}. The phrase fixes yellow, full-moon shape, and the slight leftward placement without demanding exact coordinates from memory. Mark the canvas centre mentally, then move the imagined circle a modest step toward the hoist while leaving it vertically centred. To distinguish Japan, change both setting and placement: Japan uses a red disc centred on white. To distinguish Bangladesh, remember its red disc on green, also offset toward the hoist.`,
      `A complete ${k} memory includes calm blue space around every side of the moon. If the disc approaches an edge or fills most of the height, its scale has become too aggressive.`
    ], bullets: [] },
    { id: "steps", heading: "Place the Moon From a Measured Centre", paragraphs: [
      `Fill the ${k} canvas with a consistent light blue. Mark the geometric centre at 150,90, then shift the intended moon centre left by a modest amount while keeping y=90. Draw a true circle using an ellipse tool with equal horizontal and vertical radii. Fill it golden yellow and remove any outline. Compare blue margins above and below to confirm vertical centring, then compare left and right space to verify the deliberate hoist shift. The right margin should be larger without making the composition look pinned to the pole.`,
      `Finish the ${k} by checking the circle at thumbnail size. A clean silhouette and restrained offset matter more than adding texture or lunar detail that the design does not contain.`
    ], bullets: ["Start with a complete light blue field.", "Mark the centre, then shift the moon modestly toward the hoist.", "Keep the disc circular, yellow, and free of outlines or rays."] },
    { id: "mistakes", heading: "Common Palau Flag Drawing Mistakes", paragraphs: [
      `The most common ${k} error is centring the moon exactly, which removes its characteristic hoist offset. Others place it too far left, stretch it into an oval, use a white or orange disc, or darken the field to navy. Some players add stars, a crescent cutout, craters, or sun rays. None belongs on the national design. Confusion with Japan or Bangladesh can also change the field and disc colours together. Correct the broad field first, then vertical centring, horizontal offset, diameter, and fine hue in that order.`,
      `If the ${k} comparison is close, examine negative space rather than the disc alone. Unequal top and bottom margins reveal vertical drift that may be hard to see against a uniform field.`
    ], bullets: [] },
    { id: "history", heading: "A 1981 Design for the Republic", paragraphs: [
      `The ${k} was adopted on 1 January 1981 when Palau became a self-governing republic in free association negotiations that followed the Trust Territory era. Blau J. Skebong is credited with the winning design. Rather than copying the Japanese flag, as is sometimes casually claimed, official Palauan explanations ground the blue field and golden full moon in local oceanic setting and cultural understandings of auspicious lunar timing. The offset disc creates visual balance while giving the design its own construction. Palau later entered the Compact of Free Association with the United States and became fully independent in 1994 without changing the flag.`,
      `For drawing practice, the ${k} history reinforces that the disc is a full moon and that its simple placement is intentional, not an imprecise version of another national flag.`
    ], bullets: [] },
    { id: "score", heading: "How Vexle Scores the Palau Flag", paragraphs: [
      `Vexle compares a submitted ${k} with a structured light-blue field and fixed yellow disc. A wrong field affects most of the canvas, an oversized moon changes a broad circular area, and a placement error creates crescent-shaped differences on opposing sides. The percentage is visual-memory feedback, not legal approval of a physical 5:8 flag. Inspect field, size, vertical centre, and hoist offset in that order, then retry after selecting one correction.`,
      `Editorial analytics for the ${k} guide exclude the bitmap, score, result identifier, session, and player account. The page explains the private comparison without collecting game output as article data.`
    ], bullets: [] },
  ],
  faqHeading: "Palau Flag Drawing Questions",
  faqs: [
    { question: "Is the yellow moon exactly centred?", answer: `No. The moon on the ${k} is vertically centred but shifted slightly toward the hoist. That restrained leftward offset is a defining feature of the design.` },
    { question: "Is the disc a sun or a moon?", answer: `The yellow disc on the ${k} represents the full moon. Palauan explanations connect it with favorable timing for important activities, tranquility, peace, and love.` },
    { question: "How is Palau different from Japan?", answer: `The ${k} uses a yellow hoist-shifted disc on light blue. Japan uses a red disc placed at the centre of a white field. Colour, background, and position all differ.` },
  ],
  relatedHeading: "Compare National Disc Designs",
  relatedIntro: "Continue with Japan for a centred red sun on white, or use published emblem guides such as India and Brazil to practise circular forms with more internal detail.",
  relatedSlugs: ["japan", "india", "brazil"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "Design, moon meaning, and national history were checked against Palauan government and comparative reference material.",
  sources: [
    { title: "About Palau", publisher: "Republic of Palau", url: "https://www.palaugov.pw/about-palau/", tier: "primary" },
    { title: "Palau country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/palau/", tier: "secondary" },
  ],
  finalCta: { heading: "Retry With a Measured Hoist Offset", body: `Draw the ${k} again on a light blue field. Place a circular yellow moon on the vertical centre, shift it slightly left, and compare the surrounding blue space before reveal.` },
  author: "Vexle Editorial", reviewer: "Vexle Independent Review", reviewedAt: "2026-07-21",
});
