import { defineStructuredFlagGuide } from "./belgium";

export const surinameFlagPage = defineStructuredFlagGuide({
  slug: "suriname",
  code: "sr",
  country: "Suriname",
  keyword: "Suriname flag",
  secondaryKeywords: ["Surinamese flag drawing", "green white red flag", "yellow star flag", "Suriname stripe proportions", "draw Suriname online"],
  title: "Suriname Flag Drawing Guide, Weighted Bands and Star",
  description: "Draw the Suriname flag from memory and learn its green-white-red-white-green band weights, centred yellow star, official proportions, mistakes, and scoring.",
  ogTitle: "Suriname Flag Drawing Practice and Weighted Stripe Guide",
  ogDescription: "Practise Suriname's five weighted bands and central yellow star, then study official geometry, memory cues, history, and Vexle comparison feedback.",
  hero: "The {k} looks like five stripes at first glance, but their heights follow a deliberate 2:1:4:1:2 rhythm. A large yellow star sits in the wide red centre. Remembering colour order is only the beginning; proportion, central placement, and emblem scale determine whether the composition feels correct.",
  practice: [
    "Begin the {k} by dividing the height into ten equal units. Allocate two green, one white, four red, one white, and two green units, then place one upright yellow star at the centre of the broad red band.",
    "Build the {k} bands before the emblem and keep every boundary horizontal. The star should fit comfortably inside red without crossing either white separator. Submit only after checking the mirrored top and bottom band sequence.",
  ],
  sections: [
    { id: "recall", heading: "Retrieve the Two-One-Four-One-Two Rhythm", a: "Recall the {k} with the weighted sequence 2:1:4:1:2, not as five equal stripes. Pair those numbers with green-white-red-white-green. After reveal, decide whether the mismatch came from order, weight, star size, or centre placement.", b: "A controlled {k} retry preserves the correct half of the mirror. If both outer green bands and white separators matched, leave them fixed and adjust the central red height or yellow emblem alone. One measured change makes score movement interpretable." },
    { id: "official-structure", heading: "Follow the Government's Five-Band Specification", a: "Suriname's government describes the {k} as a rectangle with five horizontal bars and one five-pointed star. It specifies the colour order as green, white, bright red, white, green and the heights as 2:1:4:1:2.", b: "Those official {k} weights make the red centre twice as tall as either green outer band and four times as tall as either white separator. Mark all four boundaries from cumulative units before applying colour to prevent gradual drift." },
    { id: "star", heading: "Centre the Yellow Star in Red", a: "The yellow five-pointed star on the {k} is centred on the flag's vertical and horizontal midlines. One point faces upward, and the two lower points create a stable base. Keep all five tips fully inside the red band.", b: "Government specifications relate the {k} star's outer radius to the width of a green band, providing a practical scale cue. The emblem should command the centre without touching the white separators or becoming a small decorative dot." },
    { id: "symmetry", heading: "Use the Centreline as a Mirror", a: "The {k} is vertically symmetrical in its band weights: green and white above are repeated in reverse below. Compare the top green height with the bottom green, then the two white separators. The central red region absorbs the remaining four units.", b: "This mirrored {k} structure makes tilted boundaries easy to detect. Check stripe heights at both hoist and fly. A line that rises across the canvas creates different band weights even when one edge was measured correctly." },
    { id: "memory", heading: "Remember Green Gates Around a Red Hall", a: "Use “green gates, white thresholds, red hall” to retrieve the {k}. The hall is widest and contains the yellow star. Attach 2-1-4-1-2 to the image so the language carries both position and proportion.", b: "Separate the {k} from Myanmar by checking where the star sits and how bands are weighted. Suriname has five mirrored bands and a yellow star inside red; Myanmar uses three equal yellow-green-red bands with a large white star." },
    { id: "history", heading: "Connect the Current Design to 1975", a: "The current {k} entered official use on 25 November 1975 when Suriname became an independent republic. The government explains the star as national unity and the colour meanings while also publishing detailed construction measurements.", b: "That adoption history supports the visible {k} as one unified design rather than a set of decorative additions. Do not reproduce the five differently coloured stars from Suriname's earlier flag or add the national coat of arms." },
    { id: "mistakes", heading: "Correct Equal-Stripe Assumptions", a: "The largest {k} mistake is dividing the field into equal fifths. That makes white too large and red too small. Use ten units instead, then allocate 2, 1, 4, 1, and 2 before drawing the star.", b: "Other {k} errors include a white or green star, an emblem that touches separators, and mismatched outer greens. Confirm the palette from outside inward, then inspect star radius and vertical rotation. Correct geometry before fine shade adjustments." },
    { id: "proportions", heading: "Preserve the Official Two-to-Three Frame", a: "The government specifies the {k} height and length in a two-to-three relationship. Vexle's 300×180 frame is wider, so the browser model emphasizes the official internal 2:1:4:1:2 band weights and centred emblem rather than textile dimensions.", b: "Fill the normalized {k} canvas rather than adding blank side margins. Transfer the relationships that remain meaningful across frames: mirrored bands, dominant red centre, equal white separators, and a star centred on both axes." },
    { id: "scoring", heading: "Read Proportion Before Emblem Feedback", a: "Vexle compares the {k} with a versioned structured model. Incorrect band weights move long horizontal boundaries and affect many pixels, while the yellow star adds emblem placement and edge evidence. A correct star cannot fully repair equalized stripes.", b: "Review the revealed {k} from top to bottom, confirming 2-1-4-1-2 before inspecting star centre and radius. The match percentage is memory feedback inside the game and not certification for manufacturing an official banner." },
  ],
  faqs: [
    { question: "Are the five Suriname flag stripes equal?", answer: "No. The {k} band heights follow 2:1:4:1:2 from top to bottom. The central red band is widest, the white separators are narrowest, and the outer greens match." },
    { question: "What colour is the star on Suriname's flag?", answer: "The {k} uses one yellow five-pointed star centred in the red band. Its official scale relates to the green band width, and all five tips remain inside red." },
    { question: "When was Suriname's current flag adopted?", answer: "The current {k} was adopted on 25 November 1975 as Suriname became an independent republic. It replaced an earlier design that used five differently coloured stars." },
  ],
  relatedSlugs: ["myanmar", "ghana", "the-gambia"],
  relatedIntro: "Compare published striped-star exercises to practise weighted bands, central emblem colour, and the difference between mirrored five-band and equal three-band structures.",
  sourcesIntro: "The construction, measurements, symbolism, and adoption date were checked against Suriname's government portal and an institutional reference.",
  sources: [
    { title: "Surinaamse Vlag", publisher: "Government of Suriname", url: "https://gov.sr/suriname/", tier: "primary" },
    { title: "Suriname country reference", publisher: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/countries/suriname/", tier: "secondary" },
  ],
  finalHeading: "Retry Suriname in Ten Vertical Units",
  finalBody: "Rebuild the {k} with the 2-1-4-1-2 height rhythm, mirror the outer bands, and centre one yellow star inside red. Check proportions before submitting.",
  reviewedAt: "2026-07-22",
});
