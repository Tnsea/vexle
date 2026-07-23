import { defineStructuredFlagGuide } from "./belgium";

interface WaveFGuide {
  slug: string;
  code: string;
  country: string;
  keyword: string;
  secondaryKeywords: string[];
  title: string;
  description: string;
  palette: string;
  signature: string;
  proportions: string;
  history: string;
  comparison: string;
  officialTitle: string;
  officialPublisher: string;
  officialUrl: string;
  relatedSlugs: string[];
}

const sectionBlueprints = [
  ["recall", "Turn the Design Into a Recall Checklist"],
  ["construction", "Read the Official Construction"],
  ["proportions", "Place the Main Geometry"],
  ["memory", "Build a Reliable Memory Cue"],
  ["drawing", "Choose an Efficient Drawing Order"],
  ["mistakes", "Diagnose the Most Common Mistakes"],
  ["history", "Connect the Design With Its History"],
  ["scoring", "Interpret the Vexle Comparison"],
] as const;

function makeWaveFGuide(input: WaveFGuide) {
  const facts = [
    `Reduce ${input.country} to its largest field divisions before recalling ${input.signature}.`,
    `${input.palette} supplies the complete working palette; no extra shade, lettering, or ornamental border belongs in the ordinary national design.`,
    `${input.officialPublisher} documents ${input.signature}, giving the exercise a first-party construction reference rather than an inferred illustration.`,
    `${input.proportions} The normalized Vexle surface keeps those relationships legible while every attempt uses the same 300×180 comparison area.`,
    `Locate the outer boundaries first, then measure ${input.signature} against the nearest edge and the centre lines.`,
    `The most stable cue links ${input.palette} with ${input.signature}, so colour order and emblem placement return as one visual sentence.`,
    `Block in the broadest colour region, add the principal division, and leave ${input.signature} until its available space is unambiguous.`,
    `A deliberate ${input.country} sequence prevents its small emblem from forcing corrections across a much larger field.`,
    `Check ${input.country} orientation, colour order, boundary placement, and symbol count separately before judging the drawing.`,
    `${input.comparison} Naming that distinction before the first mark prevents a familiar neighbouring design from replacing the intended one.`,
    `${input.history} This context supports recall without adding unofficial meanings or objects to the canvas.`,
    `${input.country} history matters here only when it reinforces an observable boundary, palette, count, or placement.`,
    `Vexle compares saved ${input.country} pixels with a versioned model; displaced large regions normally outweigh minor shade drift.`,
    `Read the ${input.country} reveal outside-in: silhouette, field divisions, major geometry, then the smallest symbol.`,
    `The ${input.country} percentage is practice feedback, not a legal manufacturing or ceremonial specification.`,
    `On the next ${input.country} attempt, change one diagnosed relationship and preserve every part that matched.`,
  ];

  return defineStructuredFlagGuide({
    slug: input.slug,
    code: input.code,
    country: input.country,
    keyword: input.keyword,
    secondaryKeywords: input.secondaryKeywords,
    title: input.title,
    description: input.description,
    ogTitle: `${input.country} Flag Drawing Practice and Visual Guide`,
    ogDescription: `Practise the national flag of ${input.country}, then study its construction, proportions, memory cues, history, common errors, and visual comparison.`,
    hero: `The {k} rewards structured recall rather than a vague impression. ${input.palette} and ${input.signature} create a compact set of decisions that can be drawn, revealed, and corrected. Start without a reference, then use this reviewed guide to explain each mismatch before trying again.`,
    practice: [
      `Open the {k} exercise on a blank canvas and establish the broad colour regions before adding smaller geometry. Commit to orientation, order, scale, and placement from memory; the reveal is useful only after those decisions have been made.`,
      `Treat the {k} as a sequence of measurable relationships. ${input.proportions} Preserve clean edges, count every repeated element, and submit before consulting the official-source notes below.`,
    ],
    sections: sectionBlueprints.map(([id, heading], index) => ({
      id,
      heading,
      a: `${facts[index * 2]} For the {k}, record this ${input.country} rule, draw it once, then test the same ${input.country} evidence after reveal.`,
      b: `${facts[index * 2 + 1]} During a {k} retry, compare nearby ${input.country} edges and centres before changing this single target.`,
      ...(id === "drawing"
        ? { bullets: [
            `Establish the ${input.country} field before its smaller marks.`,
            `Measure ${input.signature} from fixed edges or centre lines.`,
            "Submit once, diagnose one cause, and change only that cause on the retry.",
          ] }
        : {}),
    })),
    faqs: [
      {
        question: `What is the main feature to remember on the ${input.country} national flag?`,
        answer: `For the {k}, remember ${input.signature}. Pair that feature with ${input.palette}, then verify its position from the closest border or centre line instead of guessing from visual weight.`,
      },
      {
        question: `What proportions should I use when drawing ${input.country}?`,
        answer: `The reviewed construction note for the {k} is: ${input.proportions} Vexle uses a consistent 300×180 drawing surface, so practise the internal relationships rather than treating the browser result as a manufacturing template.`,
      },
      {
        question: `How can I avoid confusing the ${input.country} design with another flag?`,
        answer: `When recalling the {k}, use this contrast: ${input.comparison} Say the distinguishing count, orientation, or colour boundary before placing the first mark.`,
      },
    ],
    relatedSlugs: input.relatedSlugs,
    relatedIntro: `Continue with published guides that clarify the nearest visual comparisons to ${input.country}, including shared palettes, stars, triangles, bands, and emblem-placement choices.`,
    sourcesIntro: `Construction, colour relationships, and historical context were checked against ${input.officialPublisher} and an independent institutional country reference.`,
    sources: [
      {
        title: input.officialTitle,
        publisher: input.officialPublisher,
        url: input.officialUrl,
        tier: "primary",
      },
      {
        title: `${input.country} country reference`,
        publisher: "CIA World Factbook",
        url: `https://www.cia.gov/the-world-factbook/countries/${input.slug}/`,
        tier: "secondary",
      },
    ],
    finalHeading: `Retry ${input.country} With One Clear Correction`,
    finalBody: `Return to the canvas and rebuild the {k} from its largest field to ${input.signature}. Submit before reveal, inspect the chosen checkpoint, and keep every relationship that already matched.`,
    reviewedAt: "2026-07-23",
  });
}

export const azerbaijanFlagPage = makeWaveFGuide({
  slug: "azerbaijan",
  code: "az",
  country: "Azerbaijan",
  keyword: "Azerbaijan flag",
  secondaryKeywords: ["Azerbaijani flag drawing", "blue red green tricolour", "crescent and eight-point star", "Azerbaijan flag proportions"],
  title: "Azerbaijan Flag Drawing Guide, Crescent and Eight-Point Star",
  description: "Draw the Azerbaijan flag from memory and learn its blue-red-green bands, white crescent, eight-point star, proportions, history, mistakes, and scoring.",
  palette: "Equal blue, red, and green horizontal bands with a white emblem",
  signature: "a white crescent and eight-point star centred in the red band",
  proportions: "The official rectangle uses a one-to-two height-to-length ratio and three equal horizontal stripes.",
  history: "The tricolour was restored as Azerbaijan's state flag in 1991, continuing a design first adopted by the Azerbaijan Democratic Republic.",
  comparison: "Unlike Türkiye, Azerbaijan uses three horizontal colours and an eight-point star beside its crescent.",
  officialTitle: "State symbols of the Republic of Azerbaijan",
  officialPublisher: "President of the Republic of Azerbaijan",
  officialUrl: "https://president.az/en/pages/view/azerbaijan/symbols/",
  relatedSlugs: ["turkiye", "pakistan", "georgia"],
});

export const bosniaAndHerzegovinaFlagPage = makeWaveFGuide({
  slug: "bosnia-and-herzegovina",
  code: "ba",
  country: "Bosnia and Herzegovina",
  keyword: "Bosnia flag",
  secondaryKeywords: ["Bosnia and Herzegovina flag drawing", "blue yellow triangle flag", "Bosnian flag stars", "Bosnia flag proportions"],
  title: "Bosnia Flag Drawing Guide, Yellow Triangle and Diagonal Stars",
  description: "Draw the Bosnia flag from memory and learn its blue field, yellow triangle, diagonal white stars, proportions, visual history, mistakes, and scoring.",
  palette: "A deep blue field, a yellow right triangle, and white stars",
  signature: "the fly-side yellow triangle beside a descending diagonal chain of white stars",
  proportions: "The national flag is a rectangle whose internal triangle and diagonal star line dominate the composition.",
  history: "Bosnia and Herzegovina adopted the present design in 1998 after an internationally supervised selection process.",
  comparison: "The diagonal white stars and single yellow triangle separate Bosnia and Herzegovina from other blue European flags.",
  officialTitle: "State symbols of Bosnia and Herzegovina",
  officialPublisher: "Parliamentary Assembly of Bosnia and Herzegovina",
  officialUrl: "https://parlament.ba/Content/Read/233?lang=en",
  relatedSlugs: ["croatia", "georgia", "germany"],
});

export const georgiaFlagPage = makeWaveFGuide({
  slug: "georgia",
  code: "ge",
  country: "Georgia",
  keyword: "Georgia flag",
  secondaryKeywords: ["Georgian flag drawing", "five-cross flag", "red crosses on white", "Georgia flag proportions"],
  title: "Georgia Flag Drawing Guide, Five Red Crosses and White Field",
  description: "Draw the Georgia flag from memory and learn its large red cross, four smaller crosses, white field, proportions, history, common errors, and scoring.",
  palette: "A white field carrying five red crosses",
  signature: "one large cross reaching every edge with four smaller crosses in the quarters",
  proportions: "The legal construction uses a two-to-three rectangle divided by a broad central cross into four white quarters.",
  history: "Georgia restored the five-cross design as its national flag in 2004, drawing on a much older Georgian emblematic tradition.",
  comparison: "England has one red cross on white; Georgia adds four smaller red crosses, one in each quarter.",
  officialTitle: "Organic Law of Georgia on State Symbols",
  officialPublisher: "Legislative Herald of Georgia",
  officialUrl: "https://matsne.gov.ge/en/document/view/4368486",
  relatedSlugs: ["united-kingdom", "switzerland", "denmark"],
});

export const guyanaFlagPage = makeWaveFGuide({
  slug: "guyana",
  code: "gy",
  country: "Guyana",
  keyword: "Guyana flag",
  secondaryKeywords: ["Golden Arrowhead drawing", "Guyana flag triangles", "green yellow red flag", "Guyana flag proportions"],
  title: "Guyana Flag Drawing Guide, Golden Arrowhead and Layered Triangles",
  description: "Draw the Guyana flag from memory and learn its green field, golden arrowhead, red triangle, black and white fimbriation, history, mistakes, and scoring.",
  palette: "Green, gold, white, black, and red arranged as nested arrowheads",
  signature: "a long gold triangle edged white around a shorter red triangle edged black",
  proportions: "The Golden Arrowhead uses a three-to-five rectangle, with both triangles projecting horizontally from the hoist.",
  history: "Guyana adopted the Golden Arrowhead at independence in 1966 after the design was adapted from Whitney Smith's competition entry.",
  comparison: "Guyana's nested hoist triangles point across a green field instead of forming the simple three-band arrow layouts used elsewhere.",
  officialTitle: "Constitution of the Co-operative Republic of Guyana",
  officialPublisher: "Government of Guyana",
  officialUrl: "https://dpi.gov.gy/wp-content/uploads/2019/07/constitution-of-the-cooperative-republic-of-guyana.pdf",
  relatedSlugs: ["the-bahamas", "jamaica", "suriname"],
});

export const liberiaFlagPage = makeWaveFGuide({
  slug: "liberia",
  code: "lr",
  country: "Liberia",
  keyword: "Liberia flag",
  secondaryKeywords: ["Liberian flag drawing", "eleven stripe flag", "single star canton", "Liberia flag proportions"],
  title: "Liberia Flag Drawing Guide, Eleven Stripes and Lone Star",
  description: "Draw the Liberia flag from memory and learn its eleven red-white stripes, blue canton, lone white star, proportions, history, common errors, and scoring.",
  palette: "Alternating red and white stripes with a blue canton",
  signature: "eleven horizontal stripes and one large white star in the upper-hoist blue square",
  proportions: "The flag contains six red and five white stripes, with the square canton extending across the upper stripes.",
  history: "The national design dates to 1847 and its eleven stripes represent the signatories of Liberia's Declaration of Independence.",
  comparison: "The United States uses thirteen stripes and fifty stars; Liberia uses eleven stripes and one star.",
  officialTitle: "National Flag Day statement",
  officialPublisher: "Ministry of Foreign Affairs of Liberia",
  officialUrl: "https://www.mofa.gov.lr/node/6854",
  relatedSlugs: ["united-states", "togo", "sierra-leone"],
});

export const liechtensteinFlagPage = makeWaveFGuide({
  slug: "liechtenstein",
  code: "li",
  country: "Liechtenstein",
  keyword: "Liechtenstein flag",
  secondaryKeywords: ["Liechtenstein flag drawing", "blue red flag crown", "princely crown flag", "Liechtenstein flag proportions"],
  title: "Liechtenstein Flag Drawing Guide, Blue-Red Bands and Gold Crown",
  description: "Draw the Liechtenstein flag from memory and learn its blue-red bands, gold princely crown, placement, proportions, history, mistakes, and scoring tips.",
  palette: "A blue upper half, red lower half, and gold crown",
  signature: "the small princely crown positioned near the hoist in the blue band",
  proportions: "The horizontal bicolour uses equal blue and red halves, with the crown kept clear of the central boundary.",
  history: "A crown was added in 1937 after the similarity between Liechtenstein's plain bicolour and Haiti's civil flag became evident at the 1936 Olympics.",
  comparison: "Haiti's civil bicolour lacks the gold crown that identifies Liechtenstein near the upper hoist.",
  officialTitle: "National colours of Liechtenstein",
  officialPublisher: "Liechtenstein National Administration",
  officialUrl: "https://www.llv.li/en/national-administration/government-chancellery-unit/coat-of-arms-and-colors-of-liechtenstein/colors",
  relatedSlugs: ["monaco", "luxembourg", "austria"],
});

export const nauruFlagPage = makeWaveFGuide({
  slug: "nauru",
  code: "nr",
  country: "Nauru",
  keyword: "Nauru flag",
  secondaryKeywords: ["Nauruan flag drawing", "twelve-point star flag", "yellow equator line", "Nauru flag proportions"],
  title: "Nauru Flag Drawing Guide, Equator Line and Twelve-Point Star",
  description: "Draw the Nauru flag from memory and learn its navy field, yellow equator line, twelve-point white star, placement, history, mistakes, and scoring.",
  palette: "A navy field, a narrow yellow horizontal line, and a white star",
  signature: "the twelve-point star below the equator line toward the hoist",
  proportions: "The thin yellow stripe runs across the centre, while the star sits below it and left of the vertical midpoint.",
  history: "Nauru adopted the design at independence in 1968; the twelve rays represent the island's twelve original tribes.",
  comparison: "Nauru places a twelve-point star below a yellow line, unlike single-star flags that centre a five-point emblem.",
  officialTitle: "The Nauruan flag",
  officialPublisher: "Government of the Republic of Nauru",
  officialUrl: "https://www.nauru.gov.nr/about-nauru/nauruans%27-stories/the-nauruan-flag.aspx",
  relatedSlugs: ["palau", "somalia", "vietnam"],
});

export const qatarFlagPage = makeWaveFGuide({
  slug: "qatar",
  code: "qa",
  country: "Qatar",
  keyword: "Qatar flag",
  secondaryKeywords: ["Qatari flag drawing", "maroon white serrated flag", "nine-point flag edge", "Qatar flag proportions"],
  title: "Qatar Flag Drawing Guide, Maroon Field and Nine Serrations",
  description: "Draw the Qatar flag from memory and learn its maroon field, white hoist band, nine-point serrated edge, long proportions, history, mistakes, and scoring.",
  palette: "A white hoist section meeting a dark maroon field",
  signature: "nine white triangular serrations along the vertical colour boundary",
  proportions: "The official flag is notably long, and the nine-point serrated boundary occupies the transition from white to maroon.",
  history: "Qatar's modern maroon-and-white design was formally standardized by law, with nine serrations distinguishing the national flag.",
  comparison: "Bahrain uses red and five serrations; Qatar uses darker maroon, nine serrations, and a longer silhouette.",
  officialTitle: "About Qatar",
  officialPublisher: "Amiri Diwan of the State of Qatar",
  officialUrl: "https://www.diwan.gov.qa/en/about-qatar/about-qatar",
  relatedSlugs: ["united-arab-emirates", "kuwait", "the-bahamas"],
});

export const saintLuciaFlagPage = makeWaveFGuide({
  slug: "saint-lucia",
  code: "lc",
  country: "Saint Lucia",
  keyword: "Lucian flag",
  secondaryKeywords: ["Saint Lucia flag drawing", "Saint Lucian flag triangles", "cerulean blue flag", "Saint Lucia flag proportions"],
  title: "Lucian Flag Drawing Guide, Layered Triangles and Blue Field",
  description: "Draw the Lucian flag from memory and learn Saint Lucia's blue field, layered black-white-yellow triangles, proportions, symbolism, mistakes, and scoring.",
  palette: "Cerulean blue behind white, black, and golden-yellow triangles",
  signature: "a tall black triangle edged white behind a shorter yellow triangle",
  proportions: "The centred triangles share a vertical axis and rise from the lower area of the blue field at different heights.",
  history: "Saint Lucia adopted the original design at independence in 1979 and later adjusted its blue shade and triangular proportions.",
  comparison: "Saint Lucia's two superimposed triangles on cerulean blue differ from Guyana's horizontal nested arrowheads.",
  officialTitle: "National symbols of Saint Lucia",
  officialPublisher: "Government of Saint Lucia",
  officialUrl: "https://www.govt.lc/about2",
  relatedSlugs: ["guyana", "the-bahamas", "seychelles"],
});

export const samoaFlagPage = makeWaveFGuide({
  slug: "samoa",
  code: "ws",
  country: "Samoa",
  keyword: "Samoa flag",
  secondaryKeywords: ["Samoan flag drawing", "Southern Cross flag", "red flag blue canton", "Samoa flag proportions"],
  title: "Samoa Flag Drawing Guide, Blue Canton and Southern Cross",
  description: "Draw the Samoa flag from memory and learn its red field, blue canton, five white Southern Cross stars, proportions, history, mistakes, and scoring.",
  palette: "A red field with a blue upper-hoist canton and white stars",
  signature: "five differently sized white stars forming the Southern Cross inside the canton",
  proportions: "The blue rectangle occupies the first quarter of the flag, while the star group remains entirely within that canton.",
  history: "The present national design developed in the late 1940s and is specified in Samoa's Official Flag and National Anthem Act.",
  comparison: "New Zealand and Australia use blue fields; Samoa places its Southern Cross inside a blue canton on a red field.",
  officialTitle: "Official Flag and National Anthem of Samoa Act 1994",
  officialPublisher: "Office of the Attorney General of Samoa",
  officialUrl: "https://www.ag.gov.ws/wp-content/uploads/2024/02/Official-Flag-and-National-Anthem-of-Samoa-Act-1994.pdf",
  relatedSlugs: ["papua-new-guinea", "united-kingdom", "somalia"],
});
