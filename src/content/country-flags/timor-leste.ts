import { defineStructuredFlagGuide } from "./belgium";

export const timorLesteFlagPage = defineStructuredFlagGuide({
  slug: "timor-leste",
  code: "tl",
  country: "Timor-Leste",
  keyword: "Timorese flag",
  secondaryKeywords: ["Timor-Leste flag drawing", "East Timor flag", "red flag overlapping triangles", "white guiding star", "draw Timor-Leste online"],
  title: "Timorese Flag Drawing Guide, Triangles and Guiding Star",
  description: "Draw the Timorese flag from memory and learn its red field, overlapping yellow and black triangles, angled white star, constitutional geometry, mistakes, and scoring.",
  ogTitle: "Timor-Leste Flag Drawing Practice and Triangle Construction",
  ogDescription: "Practise Timor-Leste's red field, nested hoist triangles, and white star, then study constitutional geometry, history, memory cues, and feedback.",
  hero: "The {k} builds depth with two overlapping hoist triangles: a long yellow wedge lies beneath a shorter black wedge, and a white five-pointed star turns inside black. The remaining field is red. Layer order, triangle reach, and star rotation make this a precise memory challenge.",
  practice: [
    "Begin the {k} with a complete red field. Add a yellow triangle whose base fills the hoist and point reaches halfway across, overlay a shorter black triangle reaching one third across, then place the white star inside black.",
    "Construct the {k} from the longest shape to the shortest. Keep both triangle tips on the horizontal centreline and both bases flush with the full hoist. Rotate one star point toward the upper-hoist corner before submitting.",
  ],
  sections: [
    { id: "recall", heading: "Retrieve Red, Long Yellow, Short Black, White", a: "Break the {k} into a four-colour layer sequence: red background, longer yellow triangle, shorter black triangle, white star. State long and short before drawing so the two wedges do not become equal or exchange positions.", b: "For a controlled {k} retry, preserve any correct triangle. If both tips and bases aligned, adjust only the star's centre or rotation. If the wedges were wrong, rebuild their geometry before considering the small emblem." },
    { id: "constitution", heading: "Follow the Constitutional Triangle Geometry", a: "Article 15 of Timor-Leste's Constitution describes the {k} as a rectangle with two overlapping isosceles triangles. The black triangle's height equals one third of the flag length, while the yellow triangle reaches half the length.", b: "That official {k} wording means both triangles use the full hoist as their shared base and point toward the fly along the mid-height axis. Yellow remains visible around black because its tip extends farther into the red field." },
    { id: "layers", heading: "Draw the Longer Yellow Wedge First", a: "On the {k}, draw the yellow triangle before black. Its upper and lower sloping sides connect the hoist corners to a point halfway across the flag. Overlaying black afterward reveals two yellow flanks and one yellow tip around it.", b: "The shorter black {k} triangle reaches only one third of the length. Keep its tip on the same centreline as yellow. If the wedges point at different heights, the layered composition appears twisted even when their lengths are correct." },
    { id: "star", heading: "Angle the White Guiding Star", a: "The white star sits inside the black {k} triangle. The constitutional description calls it the light that guides and specifies that one point turns toward the upper-left end. Rotate the five-point figure rather than leaving one point straight up.", b: "Keep the {k} star fully contained in black with clear dark space around all tips. It should not overlap yellow, red, or the hoist edge. Match the five outer radii before fine-tuning its distinctive angled orientation." },
    { id: "memory", heading: "Use Half Yellow, Third Black", a: "Recall the {k} with “half yellow, third black, white guides back.” Half and third retrieve the triangle lengths, while back points the star toward the upper hoist. The phrase follows the same outside-to-inside construction order.", b: "Distinguish the {k} from Mozambique by the absence of green-white-black stripes and tools. Timor-Leste uses a plain red remainder, two hoist triangles, and one white star without an emblem group or text." },
    { id: "history", heading: "Connect the Banner to Independence", a: "The {k} was first used with the 1975 proclamation of independence and was restored when Timor-Leste regained independence in 2002. The Constitution records its exact shapes and assigns meanings to yellow, black, red, and white.", b: "Use that constitutional continuity to remember the modern {k} without adding state emblems. The national coat of arms is a separate symbol. Only the layered triangles and guiding star belong on the ordinary flag." },
    { id: "mistakes", heading: "Correct Equal Triangles and Upright Stars", a: "Common {k} mistakes include making the wedges equal, drawing yellow over black, shortening the yellow point, or leaving the star upright. Mark the half-length and one-third-length tip positions before filling any triangle.", b: "Another {k} error is turning the triangles into narrow bands that do not use the full hoist. Their vertical bases span the complete flag height. Check both hoist corners and the shared centreline before correcting colour." },
    { id: "proportions", heading: "Transfer Official Length Fractions to Vexle", a: "The {k} constitutional fractions describe triangle reach relative to total length, making them portable to the normalized game frame. On a 300-pixel width, yellow reaches about 150 pixels and black about 100 pixels from the hoist.", b: "Vexle uses a shared 300×180 surface for the {k} comparison. Fill the entire frame red first and preserve the half-versus-third relationship. The game model supports memory practice rather than physical manufacturing or ceremonial specification." },
    { id: "scoring", heading: "Read Layer Order Before Star Detail", a: "Vexle compares the {k} with a versioned structured model. Wrong triangle lengths or layer order change large structural regions, while star placement and rotation add emblem evidence. Correct colours alone cannot compensate for swapped wedges.", b: "Review the revealed {k} from outside inward: red coverage, yellow half-length tip, black third-length tip, shared centreline, then angled white star. Use the percentage as a diagnostic for the next memory attempt." },
  ],
  faqs: [
    { question: "How far do the Timor-Leste flag triangles extend?", answer: "On the {k}, the yellow triangle reaches half the flag length and the overlapping black triangle reaches one third. Both use the full hoist as their base and share a mid-height point line." },
    { question: "Which direction does the white star point?", answer: "The {k} places a white five-pointed star inside black with one point turned toward the upper-left end of the flag. It is intentionally angled rather than simply upright." },
    { question: "Is East Timor the same country page as Timor-Leste?", answer: "Yes. This {k} guide uses the country's official short name, Timor-Leste. East Timor is a familiar English name, but both refer to the same national banner." },
  ],
  relatedSlugs: ["jordan", "the-bahamas", "papua-new-guinea"],
  relatedIntro: "Compare published triangle exercises to practise overlapping versus single wedges, centreline reach, star rotation, and the order in which colours cover the hoist.",
  sourcesIntro: "The composition, fractions, star orientation, and official meanings were checked against Timor-Leste's government publication of Article 15 and its symbols law.",
  sources: [
    { title: "National Symbols: Flag", publisher: "Government of Timor-Leste", url: "https://timor-leste.gov.tl/?lang=en&p=34", tier: "primary" },
    { title: "Law No. 2/2007 on National Symbols", publisher: "Ministry of Justice, Timor-Leste", url: "https://mj.gov.tl/jornal/lawsTL/RDTL-Law/RDTL-Laws/Law-2007-02.pdf", tier: "primary" },
  ],
  finalHeading: "Retry Timor-Leste Long Wedge First",
  finalBody: "Rebuild the {k} in order: red field, half-length yellow wedge, third-length black wedge, then one angled white star. Check the shared centreline before submitting.",
  reviewedAt: "2026-07-22",
});
