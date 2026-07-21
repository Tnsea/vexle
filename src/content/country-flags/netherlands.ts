import { defineCountryFlagPage } from "./schema";

export const netherlandsFlagPage = defineCountryFlagPage({
  slug: "netherlands",
  code: "nl",
  country: "Netherlands",
  primaryKeyword: "Netherlands flag",
  secondaryKeywords: [
    "Dutch flag drawing",
    "red white blue horizontal tricolour",
    "Netherlands flag proportions",
    "Dutch flag history",
    "draw the Dutch flag",
  ],
  wave: "wave-2",
  status: "published",
  metadata: {
    title: "Netherlands Flag Drawing Guide, Colours and Proportions",
    description: "Draw the Netherlands flag from memory, learn its equal red-white-blue bands, 2:3 proportions, Dutch history, common mistakes, and Vexle scoring tips today.",
    h1: "Draw the Netherlands Flag From Memory",
    ogTitle: "Netherlands Flag Drawing Practice and Visual Guide",
    ogDescription: "Try a locked Dutch flag exercise, then study the horizontal red-white-blue order, equal bands, history, similar flags, mistakes, and memory cues.",
  },
  heroDek: "The Netherlands flag is an equal horizontal tricolour of red, white, and blue. The structure is simple enough that reversed order, unequal bands, and the wrong shade family stand out immediately. Begin with a reference-free drawing, then use the three-row method and Dutch royal history below to separate this design from nearby red-white-blue flags.",
  practiceHeading: "Start the Netherlands Flag Practice",
  practiceIntro: [
    "This locked exercise asks you to reconstruct the Netherlands flag on a blank 300×180 Vexle canvas before the answer appears. Decide whether the bands run across or down, place red at the top, and divide the frame into equal thirds from memory.",
    "Use horizontal rectangles or fill for the three broad regions. The Netherlands flag contains no emblem on the ordinary national form, so clean boundaries and correct sequence carry the entire composition. After reveal, Retry Netherlands repeats the same prompt for a controlled correction.",
  ],
  sections: [
    {
      id: "how-it-works",
      heading: "How the Netherlands Flag Exercise Works",
      paragraphs: [
        "Make the first Netherlands flag drawing before using the construction details as a guide. When the model is revealed, check orientation, order, and band height in that sequence. A vertical tricolour signals confusion with another country; a blue top signals a reversed stack; a narrow white centre signals a measurement problem. Treat these as distinct causes even if all reduce one final percentage. Pick the earliest wrong decision and retry from there. If orientation and order were already correct, keep them fixed and move only a boundary. The same country and canvas remain active, making the second result evidence of one learned relationship rather than another guess at a different flag.",
      ],
      bullets: [],
    },
    {
      id: "colors-structure",
      heading: "Netherlands Flag Colours and Tricolour Structure",
      paragraphs: [
        "The Netherlands flag consists of three equal horizontal bands: red on top, white in the middle, and blue on the bottom. The ordinary national flag has no coat of arms, orange panel, or central emblem. The Royal House records that the earlier Prince's Flag used orange, white, and blue before red gradually replaced orange during the seventeenth century. For the current drawing, focus on a three-row stack with two straight horizontal boundaries. The visual weight should be even from top to bottom. If white looks like a thin separator, or if one coloured area dominates, the construction has drifted away from equal thirds even though the palette remains recognisable.",
      ],
      bullets: [],
    },
    {
      id: "official-proportions",
      heading: "Netherlands Flag Proportions Versus Vexle",
      paragraphs: [
        "The Netherlands flag is conventionally displayed at a 2:3 height-to-length ratio, with three bands of equal height. Vexle uses a shared 300×180 canvas, equivalent to 3:5, so every country can use one interaction and scoring system. The equal-third rule transfers without complication: each game band is 60 pixels high, with boundaries at 60 and 120. The broader frame difference should be understood rather than hidden, because the browser model is a normalized practice target and not a fabrication guide. Whether the flag is rendered at the customary ratio or on Vexle, the top-to-bottom sequence and equal division remain the decisive visual relationships.",
      ],
      bullets: [],
    },
    {
      id: "memory-strategy",
      heading: "A Netherlands Flag Memory Strategy",
      paragraphs: [
        "Remember the Netherlands flag as “red roof, white room, blue water.” The vertical story fixes the order from top to bottom and turns three abstract colours into a stable scene. Add “three equal floors” to protect the band heights. The water cue also helps distinguish the darker Dutch blue from Luxembourg's often lighter blue field, although exact screen colour can vary. Before drawing, trace two imaginary horizontal lines at one third and two thirds of the height, then recite the scene once. Avoid using the country's association with orange as the first cue: orange is important to Dutch royal identity, but it is not the top band of the current national flag.",
      ],
      bullets: [],
    },
    {
      id: "drawing-steps",
      heading: "Draw the Netherlands Flag as Three Equal Rows",
      paragraphs: [
        "Construct the Netherlands flag by marking the canvas at one-third intervals. On Vexle's 180-pixel height, the boundaries fall at 60 and 120 pixels. Fill the upper region red, keep the middle white, and fill the lower region blue. Extend every rectangle from the hoist edge to the fly edge so no vertical seam appears. Check that the top and bottom areas mirror each other in height before making colour adjustments. If flood fill is used, close both horizontal boundaries first; a small gap can flood the white centre or merge two bands. Finish by removing isolated marks from the white row, where even minor colour noise is visible.",
      ],
      bullets: [
        "Place both horizontal boundaries before applying the red and blue fills.",
        "Keep all three rows equal and extend each colour across the entire width.",
        "Use red rather than orange for the current national design's top band.",
      ],
    },
    {
      id: "common-mistakes",
      heading: "Common Netherlands Flag Drawing Mistakes",
      paragraphs: [
        "The most common Netherlands flag mistake is substituting orange for red because of the historic Prince's Flag and modern royal associations. Another is reversing the stack or rotating it into vertical columns. Unequal band heights are conspicuous in a design with no emblem to distract the eye. The Dutch banner can also be confused with Luxembourg, whose commonly displayed blue is lighter and whose proportions are often longer, or with other red-white-blue tricolours in a different order. Correct large structural decisions before chasing exact shades. Vexle's model uses consistent colour regions, so a clean red-white-blue sequence and two accurate one-third boundaries provide the strongest basis for improvement.",
      ],
      bullets: [],
    },
    {
      id: "history-meaning",
      heading: "Netherlands Flag History and Meaning in Brief",
      paragraphs: [
        "The Netherlands flag has roots in the struggle for Dutch independence. The Royal House notes a reference from 1572 to the Prince's Flag, whose orange, white, and blue colours drew on William of Orange and his livery. During the seventeenth century, red gradually replaced orange, producing the familiar red-white-blue arrangement. The banner became an influential early tricolour and is now visually distinct from royal standards and the orange pennant sometimes flown on royal occasions. Generic modern meanings assigned to red, white, and blue are less secure than this recorded evolution. For drawing memory, the crucial historical lesson is that orange belongs to the predecessor and royal context, while red leads the current national stack.",
      ],
      bullets: [],
    },
    {
      id: "scoring",
      heading: "How Vexle Scores the Netherlands Flag Drawing",
      paragraphs: [
        "Vexle compares the submitted canvas with its structured Netherlands flag model on the normalized 300×180 surface. The red, white, and blue coverage, horizontal orientation, top-to-bottom order, and two boundary positions determine most of the match. Replacing red with orange changes a full third of the image, while moving a boundary affects two adjoining regions. The score is designed for consistent visual-memory feedback and does not certify an official fabric colour or physical ratio. Read the revealed image as three separate rows, find the first divergence, and change only that decision on the next attempt. The page's editorial analytics event excludes both the player's drawing and accuracy result.",
      ],
      bullets: [],
    },
  ],
  faqHeading: "Netherlands Flag Drawing Questions",
  faqs: [
    {
      question: "What is the correct top-to-bottom colour order?",
      answer: "The Netherlands flag is red at the top, white in the centre, and blue at the bottom. All three bands are horizontal and equal in height, with no emblem on the ordinary national form.",
    },
    {
      question: "Why is the top stripe not orange?",
      answer: "An earlier predecessor of the Netherlands flag, known as the Prince's Flag, used orange, white, and blue. Red gradually replaced orange during the seventeenth century and leads the current national tricolour.",
    },
    {
      question: "How can I distinguish it from Luxembourg's flag?",
      answer: "The Netherlands flag typically uses a darker blue and a customary 2:3 proportion, while Luxembourg is often shown longer with a lighter blue. For Vexle recall, first secure the Dutch red-white-blue order and equal rows.",
    },
  ],
  relatedHeading: "Continue With Horizontal Band Guides",
  relatedIntro: "Compare this equal three-row structure with Germany's different order, Poland's two fields, or Ukraine's blue-yellow pair. Each related exercise begins without an answer image.",
  relatedSlugs: ["germany", "poland", "ukraine"],
  sourcesHeading: "Official Sources and Editorial Review",
  sourcesIntro: "The tricolour's historical development and present arrangement were checked against Dutch royal and country-reference sources.",
  sources: [
    {
      title: "Flag of the Netherlands",
      publisher: "Royal House of the Netherlands",
      url: "https://www.royal-house.nl/topics/monarchy/flags/flag-of-the-netherlands",
      tier: "primary",
    },
    {
      title: "Netherlands country reference",
      publisher: "CIA World Factbook",
      url: "https://www.cia.gov/the-world-factbook/countries/netherlands/",
      tier: "secondary",
    },
  ],
  finalCta: {
    heading: "Retry the Dutch Tricolour as Three Equal Floors",
    body: "Return to the exercise and rebuild the Netherlands flag with a red roof, white middle, and blue base, each exactly one third of the height. The next drawing should show whether the historic orange distraction and boundary guesses have been removed.",
  },
  author: "Vexle Editorial",
  reviewer: "Vexle Independent Review",
  reviewedAt: "2026-07-21",
});
