import { defineStructuredFlagGuide } from "./belgium";

export const seychellesFlagPage = defineStructuredFlagGuide({
  slug: "seychelles",
  code: "sc",
  country: "Seychelles",
  keyword: "Seychelles flag",
  secondaryKeywords: ["Seychellois flag drawing", "five oblique bands", "radiating flag colours", "Seychelles flag proportions", "draw Seychelles online"],
  title: "Seychelles Flag Drawing Guide, Five Radiating Bands",
  description: "Draw the Seychelles flag from memory and learn its five blue-yellow-red-white-green oblique bands, official geometry, history, mistakes, memory cues, and scoring.",
  ogTitle: "Seychelles Flag Drawing Practice and Radiating Band Guide",
  ogDescription: "Practise Seychelles' five oblique bands radiating from the lower hoist, then study official colour order, proportions, history, and Vexle feedback.",
  hero: "The {k} turns five colours into a fan that radiates from the lower hoist. Blue and yellow reach the top, red occupies the middle sweep, and white and green finish at the fly and bottom. The shared origin and ordered boundary points matter more than drawing five ordinary diagonal stripes.",
  practice: [
    "Begin the {k} by marking a common origin at the lower hoist. Divide the top edge into blue, yellow, and red thirds, and the fly edge into red, white, and green thirds. Connect each division back to the origin.",
    "Fill the {k} sectors in order from the upper hoist: blue, yellow, red, white, green. Preserve straight rays and close every wedge to the common corner. Submit only after checking that no band is parallel to its neighbour.",
  ],
  sections: [
    { id: "recall", heading: "Retrieve a Five-Colour Fan", a: "Recall the {k} as one origin and five expanding sectors, not five parallel stripes. Say blue-yellow-red-white-green while tracing a fan from top to bottom. After reveal, identify whether the first mismatch was colour order, edge division, or ray direction.", b: "For a controlled {k} retry, preserve any correctly placed ray. If the top thirds matched but the fly thirds drifted, adjust only the right-edge endpoints. Keeping stable anchors makes the next comparison explain one correction." },
    { id: "official-description", heading: "Follow the Five Oblique Bands Description", a: "Seychelles' Ministry of Foreign Affairs describes the {k} as five oblique bands of blue, yellow, red, white, and green radiating from the bottom of the hoist side. That common starting point defines the design.", b: "The {k} is therefore not a sequence of equal-width diagonal ribbons. Each sector widens away from the lower-left origin and reaches a different portion of the top, fly, or bottom edge. Draw boundaries first, then colour the resulting polygons." },
    { id: "top-edge", heading: "Divide the Top Edge Into Three", a: "Official guidance states that blue, yellow, and red occupy the {k} top edge in a 1:1:1 ratio. Mark one-third and two-third positions across the top, then connect both marks to the lower-hoist origin.", b: "At the top of the {k}, blue touches the hoist corner, yellow occupies the middle third, and red reaches the fly corner. White and green do not touch the top. This edge provides a quick colour-order checksum." },
    { id: "fly-edge", heading: "Divide the Fly Into Red, White, Green", a: "The same official guidance divides the {k} fly edge into equal red, white, and green sections. Mark one-third and two-third positions down the right edge and connect them to the lower-hoist origin.", b: "At the fly of the {k}, red occupies the upper third, white the middle, and green the lower third. Blue and yellow do not reach that edge. Together, top and fly anchors determine all five radiating sectors." },
    { id: "memory", heading: "Use Sky, Sun, People, Harmony, Land", a: "Official meanings provide a colour-order cue for the {k}: blue sky and sea, yellow sun, red people, white social justice and harmony, green land and environment. Read that sequence from upper hoist toward the bottom.", b: "To remember the {k} geometry, imagine those ideas opening like a sunrise fan from one lower-left point. The cue should preserve order and shared origin; it should not encourage curved bands, a literal sun, or landscape illustrations." },
    { id: "history", heading: "Connect the Current Design to 1996", a: "The current {k} was introduced in 1996 for the Third Republic after a nationwide competition. The Ministry of Foreign Affairs identifies Philippe Uzice as the designer and explains that it is the country's third national flag since independence in 1976.", b: "That history helps keep the {k} distinct from earlier Seychelles banners. Use the current five-colour radiating design as the practice target and do not add previous red-white-blue shapes, a coat of arms, or national text." },
    { id: "mistakes", heading: "Correct Parallel Bands and Wrong Origins", a: "The largest {k} mistake is drawing five parallel diagonals. Every interior boundary must meet the lower-hoist corner. Other errors include reversing the colour order, allowing white onto the top edge, or placing yellow on the fly.", b: "Another {k} error is dividing the full rectangle into five equal areas. The official anchor ratios apply separately to three colours on the top and three on the fly. Set those endpoints first instead of estimating sector area by eye." },
    { id: "proportions", heading: "Use Edge Ratios on the Shared Frame", a: "The {k} is commonly displayed at one unit high by two units long, while Vexle uses its shared 300×180 comparison frame. The model transfers the official equal thirds along the top and fly edges into that normalized surface.", b: "Fill the normalized {k} canvas completely. Do not add side margins to imitate a physical silhouette. The shared-origin rays, top thirds, fly thirds, and ordered colours are the meaningful relationships for memory and scoring." },
    { id: "scoring", heading: "Read Anchor Points Before Colour Area", a: "Vexle compares the {k} with a versioned structured model. Moving one ray changes two neighbouring sectors across a large triangular area, while reversing a colour affects broad palette and placement evidence. Accurate anchor points stabilize the whole fan.", b: "Review the revealed {k} in order: common lower-hoist origin, top thirds, fly thirds, then blue-yellow-red-white-green sequence. The match percentage is visual-memory feedback and does not certify an official manufactured flag." },
  ],
  faqs: [
    { question: "Where do the five national colour bands begin?", answer: "All five colour sectors of the {k} radiate from the bottom of the hoist side, the lower-left corner in a standard display. Their boundaries spread toward the top, fly, and bottom." },
    { question: "What is the national colour order?", answer: "Read the {k} from the upper hoist toward the lower fly and bottom: blue, yellow, red, white, and green. The top shows blue-yellow-red, while the fly shows red-white-green." },
    { question: "When was the current Seychelles design introduced?", answer: "The current {k} was introduced in 1996 for the Third Republic following a nationwide competition. It is the third national flag used since Seychelles became independent in 1976." },
  ],
  relatedSlugs: ["south-africa", "tanzania", "republic-of-the-congo"],
  relatedIntro: "Compare published multi-directional exercises to practise shared origins, diagonal boundaries, colour order, and the difference between radiating sectors and parallel bands.",
  sourcesIntro: "The geometry, edge ratios, colours, meanings, designer, and introduction date were checked against Seychelles' official national-symbol guidance.",
  sources: [
    { title: "Guidelines for Proper Use of National Symbols", publisher: "Ministry of Foreign Affairs and the Diaspora, Seychelles", url: "https://mfa.gov.sc/wp-content/uploads/2023/04/Guidelines-for-Proper-use-of-National-Symbols-.pdf", tier: "primary" },
    { title: "Sale of Seychelles National Flags", publisher: "Ministry of Foreign Affairs and the Diaspora, Seychelles", url: "https://mfa.gov.sc/sale-of-seychelles-national-flags/", tier: "primary" },
  ],
  finalHeading: "Retry Seychelles From One Shared Origin",
  finalBody: "Rebuild the {k} by marking top thirds and fly thirds, joining every boundary to the lower hoist, and filling blue-yellow-red-white-green in order.",
  reviewedAt: "2026-07-22",
});
