import { defineStructuredFlagGuide } from "./belgium";

interface WaveGGuide {
  slug: string;
  code: string;
  country: string;
  keyword: string;
  secondaryKeywords: string[];
  title: string;
  description: string;
  palette: string;
  layout: string;
  anchor: string;
  ratio: string;
  officialRule: string;
  measurement: string;
  memoryCue: string;
  comparison: string;
  drawingOrder: string;
  mistake: string;
  history: string;
  scoringPriority: string;
  officialTitle: string;
  officialPublisher: string;
  officialUrl: string;
  relatedSlugs: string[];
}

const sectionBlueprints = [
  ["recall-map", "Build a Country-Specific Recall Map"],
  ["colour-geometry", "Separate Colour Fields From Key Geometry"],
  ["proportions", "Measure Proportions With Fixed Anchors"],
  ["memory-cue", "Use a Visual Memory Cue That Survives Delay"],
  ["drawing-sequence", "Draw From the Largest Area Inward"],
  ["error-check", "Identify Structural Errors Before Shade Errors"],
  ["history-adoption", "Connect Adoption History to Visible Features"],
  ["comparison", "Read the Vexle Comparison as Evidence"],
] as const;

function makeWaveGGuide(input: WaveGGuide) {
  const longKeyword = input.keyword.split(" ").length >= 3;
  const secondaryReference = longKeyword ? `this ${input.country} design` : "the {k}";
  const facts = [
    `${input.layout} That arrangement is the first decision to retrieve because it determines every later edge and centre.`,
    `${input.anchor} Describe the anchor before drawing so a familiar but incorrect flag template does not take over.`,
    `${input.palette} Treat these colours as assigned regions rather than a loose collection of national hues.`,
    `${input.officialRule} This is the observable construction rule checked against the first-party reference.`,
    `${input.ratio} On Vexle's common 300×180 surface, preserve the internal relationship even when the browser frame is normalized.`,
    `${input.measurement} Compare gaps and crossings from stable borders instead of judging whether the whole image merely feels balanced.`,
    `${input.memoryCue} The cue is useful because it retrieves order, number, and position without inventing unofficial symbolism.`,
    `${input.comparison} Rehearsing that contrast is a stronger defence against substitution than memorising colour names alone.`,
    `${input.drawingOrder} Large areas should be settled before any small star, sun, triangle, or serrated edge is refined.`,
    `A clean sequence makes each correction local: close one boundary, verify it, fill its region, and only then advance to the next layer.`,
    `${input.mistake} Classify the cause as orientation, count, scale, placement, or colour order before touching the retry.`,
    `${input.comparison} Use the distinguishing geometry as the final check, because palette overlap by itself is rarely specific enough.`,
    `${input.history} Keep the historical note tied to a feature that can actually be seen and redrawn.`,
    `${input.officialPublisher} provides the primary reference used here, while the independent country source supplies a second institutional check.`,
    `${input.scoringPriority} A large displaced boundary therefore deserves attention before a tiny shade variation.`,
    `One controlled retry should change the diagnosed relationship only, allowing the next saved comparison to show whether that memory rule improved.`,
  ];

  return defineStructuredFlagGuide({
    slug: input.slug,
    code: input.code,
    country: input.country,
    keyword: input.keyword,
    secondaryKeywords: input.secondaryKeywords,
    title: input.title,
    description: input.description,
    ogTitle: `${input.country} Flag Memory Drawing and Construction Guide`,
    ogDescription: `Draw the national flag of ${input.country} from memory, then review its layout, proportions, distinguishing geometry, adoption history, common errors, and Vexle comparison.`,
    hero: `The {k} becomes easier to retain when it is reduced to a few exact relationships instead of remembered as a finished picture. ${input.layout} ${input.anchor} Draw those decisions from memory first, reveal the reviewed model, and use the guide to name the earliest mismatch before starting another attempt.`,
    practice: [
      `Begin the {k} exercise without an answer image. Establish the outer field, reserve the main colour divisions, and mark the anchor position from an edge or centre line before working on small details. Submit only after checking orientation and count.`,
      `Use the {k} attempt as a test of construction rather than illustration. ${input.ratio} Keep boundaries clean, avoid decorative additions, and let the reveal show which stored relationship needs one deliberate correction.`,
    ],
    sections: sectionBlueprints.map(([id, heading], index) => ({
      id,
      heading,
      a: `${facts[index * 2]} For the {k}, turn this observation into one short instruction that can be recovered before the first mark.`,
      b: `${facts[index * 2 + 1]} During a retry of ${secondaryReference}, inspect the nearest fixed border or centre line before changing this target.`,
      checkpoint: false,
      ...(id === "drawing-sequence"
        ? {
            bullets: [
              `Block the main ${input.country} colour regions before any emblem.`,
              `Locate ${input.anchor.toLocaleLowerCase("en-US")}`,
              "Reveal once, name one structural cause, and alter only that cause on the next attempt.",
            ],
          }
        : {}),
    })),
    faqs: [
      {
        question: `What should I remember first when drawing the flag of ${input.country}?`,
        answer: `Start the {k} with this layout rule: ${input.layout} Then retrieve ${input.anchor.toLocaleLowerCase("en-US")} before adding detail, because those two decisions control most of the visible structure.`,
      },
      {
        question: `Which proportions matter most for a ${input.country} drawing?`,
        answer: `For the {k}, use this reviewed relationship: ${input.ratio} The Vexle canvas is normalized for comparison, so measure internal bands, crossings, and emblem positions instead of treating it as a ceremonial production sheet.`,
      },
      {
        question: `How do I distinguish ${input.country} from a similar national flag?`,
        answer: `Use this contrast while recalling the {k}: ${input.comparison} Say the difference before drawing, then verify its count, orientation, or edge spacing after reveal.`,
      },
    ],
    relatedSlugs: input.relatedSlugs,
    relatedIntro: `Compare ${input.country} with reviewed country guides that share bands, stars, triangles, diagonal geometry, or a nearby palette but require a different construction decision.`,
    sourcesIntro: `Layout, proportions, and adoption context were checked against ${input.officialPublisher} and an independent institutional country reference before publication.`,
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
    finalHeading: `Redraw ${input.country} From the First Reliable Anchor`,
    finalBody: `Return to the blank canvas and rebuild the {k} from its broad fields toward the smallest defining feature. Preserve every correct relationship, change the one diagnosed checkpoint, and reveal only after the full construction is committed.`,
    reviewedAt: "2026-07-24",
  });
}

export const bahrainFlagPage = makeWaveGGuide({
  slug: "bahrain",
  code: "bh",
  country: "Bahrain",
  keyword: "Bahrain flag",
  secondaryKeywords: ["Bahraini flag drawing", "red white serrated flag", "five triangle flag edge", "Bahrain flag proportions"],
  title: "Bahrain Flag Drawing Guide, Five Serrations and Red Field",
  description: "Draw the Bahrain flag from memory and learn its white hoist, red field, five-point serrated boundary, official proportions, history, mistakes, and scoring.",
  palette: "White and red are the only colours in the ordinary national design.",
  layout: "A vertical white hoist area meets a much larger red field along a five-serration boundary.",
  anchor: "The defining anchor is the sequence of five white triangular points directed into the red field.",
  ratio: "The official construction uses a three-to-five height-to-length ratio, with the white section occupying the hoist side.",
  officialRule: "Bahrain's legal specification fixes five white serrations rather than Qatar's longer sequence.",
  measurement: "Count the five points from top to bottom and keep their peaks on one vertical guide while their bases share a second guide.",
  memoryCue: "Use “white gate, five teeth, red room” to retrieve direction, count, and dominant colour in one phrase.",
  comparison: "Qatar is darker maroon, much longer, and has nine serrations; Bahrain is red, more compact, and has five.",
  drawingOrder: "Fill the red rectangle first, reserve a white hoist block, and cut the shared boundary into five equal triangular advances.",
  mistake: "The common failures are drawing nine teeth, reversing the point direction, widening the white panel, or choosing Qatar's maroon.",
  history: "The present five-serration form was standardized in 2002, refining Bahrain's long-established red-and-white national design.",
  scoringPriority: "The red field covers most of the image, but the serrated boundary carries the country-specific recognition signal.",
  officialTitle: "Decree-Law No. 4 of 2002 concerning the flag of the Kingdom of Bahrain",
  officialPublisher: "Legislation and Legal Opinion Commission of Bahrain",
  officialUrl: "https://www.lloc.gov.bh/Legislation/HTM/L0402",
  relatedSlugs: ["qatar", "united-arab-emirates", "kuwait"],
});

export const northMacedoniaFlagPage = makeWaveGGuide({
  slug: "north-macedonia",
  code: "mk",
  country: "North Macedonia",
  keyword: "Macedonian flag",
  secondaryKeywords: ["North Macedonia flag drawing", "eight ray sun flag", "red and yellow flag", "North Macedonia flag proportions"],
  title: "Macedonian Flag Drawing Guide, Sun Disc and Eight Rays",
  description: "Draw the Macedonian flag from memory and learn North Macedonia's yellow sun, eight widening rays, red field, proportions, history, mistakes, and scoring.",
  palette: "A bright yellow sun and rays sit on a red field with no additional colour.",
  layout: "A centred circular sun sends eight broadening rays to every side and corner of the rectangular field.",
  anchor: "The centre of the sun disc is also the meeting point for the vertical, horizontal, and diagonal ray pairs.",
  ratio: "The national flag uses a one-to-two height-to-length ratio, with a central disc measuring one seventh of the flag length.",
  officialRule: "The official state-symbol description requires eight sun rays extending from the disc to the edges of the red field.",
  measurement: "Place the four cardinal rays first, then aim the four diagonal rays at the corners so all eight share one centre.",
  memoryCue: "Recall a compass with eight yellow directions radiating from one sun on an uninterrupted red background.",
  comparison: "Japan centres a disc without rays, while North Macedonia joins its central disc to all four borders and four corners.",
  drawingOrder: "Lay down red, mark the exact centre, sketch the eight tapered rays under the disc, and close with the circular sun.",
  mistake: "Typical errors include using thin straight spokes, drawing sixteen rays, shifting the disc, or leaving gaps before the outer edges.",
  history: "North Macedonia adopted the present sun design in 1995 after replacing the earlier Vergina Sun flag.",
  scoringPriority: "The eight rays span almost the whole frame, so their direction and widening geometry affect more area than the disc outline.",
  officialTitle: "Republic of North Macedonia: State symbols",
  officialPublisher: "President of the Republic of North Macedonia",
  officialUrl: "https://pretsedatel.mk/en/republic-of-north-macedonia/",
  relatedSlugs: ["japan", "namibia", "argentina"],
});

export const rwandaFlagPage = makeWaveGGuide({
  slug: "rwanda",
  code: "rw",
  country: "Rwanda",
  keyword: "Rwanda flag",
  secondaryKeywords: ["Rwandan flag drawing", "blue yellow green flag", "twenty-four ray sun", "Rwanda flag proportions"],
  title: "Rwanda Flag Drawing Guide, Blue Field and Golden Sun",
  description: "Draw the Rwanda flag from memory and learn its half-height blue band, yellow and green bands, fly-side golden sun, proportions, history, and scoring.",
  palette: "Sky blue fills the upper half, while yellow and green form equal lower quarters and gold defines the sun.",
  layout: "Three horizontal bands use a two-one-one height relationship, with a twenty-four-ray sun high toward the fly.",
  anchor: "The sun belongs in the upper fly corner area rather than at the geometric centre of the whole flag.",
  ratio: "The rectangular design uses a two-to-three ratio, and the blue stripe is twice the height of either lower stripe.",
  officialRule: "Rwanda's national-symbol guidance specifies blue above yellow and green, with a golden sun placed near the upper fly.",
  measurement: "Set the blue boundary at half height, divide the lower half once more, and centre the sun inside the fly-side blue area.",
  memoryCue: "Remember “wide blue sky, thin yellow light, thin green land, sun at sunset side” as a top-to-bottom map.",
  comparison: "Gabon also uses green, yellow, and blue bands, but reverses the vertical order and has no fly-side sun.",
  drawingOrder: "Build the three bands in their two-one-one rhythm, then add the twenty-four rays, blue ring, and gold centre.",
  mistake: "Frequent errors make all three bands equal, move the sun to the middle, reduce the ray count, or swap yellow and green.",
  history: "The current design was adopted in 2001 as a new national flag with a distinct palette and sun emblem.",
  scoringPriority: "The half-height blue region dominates the pixel area, while the off-centre sun provides the strongest local identity check.",
  officialTitle: "National symbols of Rwanda",
  officialPublisher: "Government of Rwanda",
  officialUrl: "https://www.gov.rw/government/publications/national-symbols",
  relatedSlugs: ["gabon", "ghana", "namibia"],
});

export const namibiaFlagPage = makeWaveGGuide({
  slug: "namibia",
  code: "na",
  country: "Namibia",
  keyword: "Namibia flag",
  secondaryKeywords: ["Namibian flag drawing", "diagonal red band flag", "twelve ray sun", "Namibia flag proportions"],
  title: "Namibia Flag Drawing Guide, Diagonal Band and Golden Sun",
  description: "Draw the Namibia flag from memory and learn its blue-green diagonal fields, white-edged red band, twelve-ray sun, legal proportions, history, and scoring.",
  palette: "Blue, red, green, white, and gold are arranged around one rising diagonal.",
  layout: "A red band edged in white climbs from the lower hoist to the upper fly, separating blue above from green below.",
  anchor: "A golden twelve-ray sun sits in the upper-hoist blue field and contains a blue ring around its centre.",
  ratio: "Schedule 6 of the Constitution specifies a two-to-three rectangle and fixes the diagonal band's borders and sun placement.",
  officialRule: "The constitutional construction requires equal white borders around the red diagonal and twelve straight sun rays.",
  measurement: "Draw three parallel rising guides for white, red, and white before filling the two outer triangular fields.",
  memoryCue: "Picture dawn in the blue upper hoist, a red road climbing right, and green land below that road.",
  comparison: "Tanzania also uses a rising diagonal, but its centre is black with yellow borders and it carries no sun.",
  drawingOrder: "Start with blue, establish the lower green field, layer the broad white diagonal, place a narrower red band, then construct the sun.",
  mistake: "Common errors reverse the diagonal, omit a white border, put green above blue, or draw a smooth disc without twelve rays.",
  history: "Namibia adopted the flag at independence in 1990, and its detailed construction is embedded in the national Constitution.",
  scoringPriority: "The diagonal boundaries cross the full rectangle, making their slope and width more influential than a minor sun-centre adjustment.",
  officialTitle: "Constitution of the Republic of Namibia, Schedule 6",
  officialPublisher: "Office of the Attorney-General of Namibia",
  officialUrl: "https://www.oag.gov.na/documents/2666680/4635715/Constitution%2Bof%2BNamibia.pdf/6cdebbba-bb74-bba3-2a82-285b63b23713?t=1724144040007",
  relatedSlugs: ["tanzania", "trinidad-and-tobago", "rwanda"],
});

export const malawiFlagPage = makeWaveGGuide({
  slug: "malawi",
  code: "mw",
  country: "Malawi",
  keyword: "Malawi flag",
  secondaryKeywords: ["Malawian flag drawing", "black red green flag", "rising sun flag", "Malawi flag proportions"],
  title: "Malawi Flag Drawing Guide, Three Bands and Rising Sun",
  description: "Draw the Malawi flag from memory and learn its black-red-green bands, red rising sun with thirty-one rays, proportions, history, errors, and scoring.",
  palette: "Equal black, red, and green horizontal bands are joined by a red rising sun.",
  layout: "The black band is on top, red occupies the middle, green is below, and a red half-sun rises from the black-red boundary.",
  anchor: "The semicircular sun is centred horizontally and shows thirty-one rays entirely within the black upper band.",
  ratio: "The national design uses a two-to-three rectangle divided into three equal horizontal stripes.",
  officialRule: "The reviewed government representation fixes the band order and the centred red rising sun above the middle stripe.",
  measurement: "Divide the height into equal thirds, mark the centre of the first boundary, and keep the sun symmetric around that vertical line.",
  memoryCue: "Say “black sky, red horizon, green ground” and let the red sun rise upward from the horizon.",
  comparison: "Ghana shares red, yellow, and green Pan-African colours but uses a black star and a different stripe order.",
  drawingOrder: "Fill the three equal bands, then build the thirty-one red rays above the first boundary and close them with a semicircle.",
  mistake: "Typical mistakes use a full sun, point the rays downward, place red at the top, or reduce the ray crown to a few large spikes.",
  history: "Malawi first adopted the design at independence in 1964 and restored it in 2012 after a short-lived modification.",
  scoringPriority: "Equal band placement controls most of the frame, while the rising sun verifies direction, centre, and repeated-element count.",
  officialTitle: "About Malawi",
  officialPublisher: "Malawi High Commission in the United Kingdom",
  officialUrl: "https://www.malawihighcommission.co.uk/index.php/about-malawi",
  relatedSlugs: ["ghana", "cameroon", "namibia"],
});

export const burundiFlagPage = makeWaveGGuide({
  slug: "burundi",
  code: "bi",
  country: "Burundi",
  keyword: "Burundi flag",
  secondaryKeywords: ["Burundian flag drawing", "white saltire flag", "three six-point stars", "Burundi flag proportions"],
  title: "Burundi Flag Drawing Guide, White Saltire and Three Stars",
  description: "Draw the Burundi flag from memory and learn its white saltire, red-green fields, central disc, three six-point stars, proportions, history, and scoring.",
  palette: "White geometry separates alternating red and green fields, with red and green repeated inside the centre.",
  layout: "A broad white diagonal cross creates red upper and lower fields and green hoist and fly fields around a white disc.",
  anchor: "Three red six-point stars outlined in green form an upright triangular cluster inside the central white circle.",
  ratio: "The national flag is commonly constructed at three-to-five, with the saltire meeting behind a large centred disc.",
  officialRule: "Burundi's national-symbol description specifies the white diagonal cross, four coloured sections, and three outlined stars.",
  measurement: "Find the rectangle centre first, aim both diagonal arms through it, and keep the disc large enough to isolate all three stars.",
  memoryCue: "Recall “red north and south, green west and east, three stars on a white island.”",
  comparison: "Jamaica also uses a saltire, but it has black and green fields, a gold cross, and no central disc or stars.",
  drawingOrder: "Reserve the white saltire, fill the two red and two green wedges, cover the crossing with a disc, then place the three stars.",
  mistake: "Frequent errors swap the field pairs, use five-point stars, rotate the star triangle, or let the disc become too small.",
  history: "Burundi adopted the national flag at independence in 1962 and later fixed the present three-star arrangement.",
  scoringPriority: "The saltire establishes four large regions, while the star count and six-point form decide whether the centre reads correctly.",
  officialTitle: "National symbols of Burundi",
  officialPublisher: "Ministry of Foreign Affairs of Burundi",
  officialUrl: "https://www.mae.gov.bi/en/national-symbols/",
  relatedSlugs: ["jamaica", "georgia", "rwanda"],
});

export const djiboutiFlagPage = makeWaveGGuide({
  slug: "djibouti",
  code: "dj",
  country: "Djibouti",
  keyword: "Djibouti flag",
  secondaryKeywords: ["Djiboutian flag drawing", "blue green white triangle flag", "red star flag", "Djibouti flag proportions"],
  title: "Djibouti Flag Drawing Guide, White Triangle and Red Star",
  description: "Draw the Djibouti flag from memory and learn its blue-green bands, white hoist triangle, red five-point star, proportions, history, mistakes, and scoring.",
  palette: "Light blue, green, white, and red occupy four clearly separated roles.",
  layout: "Equal blue and green horizontal bands sit behind a white triangle that projects from the hoist to the flag centre.",
  anchor: "A single upright red five-point star is centred vertically inside the white hoist triangle.",
  ratio: "The rectangular flag uses a two-to-three proportion, with the triangle point reaching the horizontal midpoint.",
  officialRule: "Article 2 of Djibouti's Constitution names the blue, green, and white flag with its red five-point star.",
  measurement: "Divide the rectangle across its middle, connect both hoist corners to the central point, then centre the star within the remaining white area.",
  memoryCue: "Remember blue water above green land, opened by a white arrow carrying one red star.",
  comparison: "The Bahamas also has a hoist triangle and horizontal bands, but its triangle is black and it has no star.",
  drawingOrder: "Lay down the blue and green halves, cover the hoist with a white triangle, and finish with one red star.",
  mistake: "Common errors place green above blue, stretch the triangle past centre, enlarge the star, or substitute a black triangle.",
  history: "Djibouti adopted the present flag when the republic became independent in 1977.",
  scoringPriority: "The two equal bands set the broad balance, and the white triangle's reach strongly affects the remaining coloured area.",
  officialTitle: "Constitution of the Republic of Djibouti",
  officialPublisher: "Presidency of the Republic of Djibouti",
  officialUrl: "https://www.presidence.dj/index.php/page/la-constitution-de-la-republique-de-djibouti",
  relatedSlugs: ["the-bahamas", "somalia", "jordan"],
});

export const guineaBissauFlagPage = makeWaveGGuide({
  slug: "guinea-bissau",
  code: "gw",
  country: "Guinea-Bissau",
  keyword: "Guinea Bissau flag",
  secondaryKeywords: ["Guinea-Bissau flag drawing", "red yellow green flag", "black star hoist", "Guinea-Bissau flag proportions"],
  title: "Guinea Bissau Flag Drawing Guide, Hoist Band and Black Star",
  description: "Draw the Guinea Bissau flag from memory and learn its red hoist, yellow-green fly bands, black star, proportions, adoption history, errors, and scoring.",
  palette: "A red vertical hoist panel meets yellow above green, with a black emblem.",
  layout: "The fly is divided into equal yellow and green horizontal bands while one full-height red panel occupies the hoist.",
  anchor: "A black five-point star is centred in the red vertical panel rather than in the yellow-green fly.",
  ratio: "The national flag uses a one-to-two rectangle, with the red hoist panel measuring about one third of the length.",
  officialRule: "The official national-symbol account identifies the red vertical band, the yellow and green horizontal fields, and the black star.",
  measurement: "Set the vertical boundary before the horizontal one, then centre the star using only the red panel's width and full height.",
  memoryCue: "Read the design as a red doorway with one black star opening onto yellow sky and green ground.",
  comparison: "Benin also combines a green hoist with yellow and red fly bands, but Guinea-Bissau uses a red hoist and a black star.",
  drawingOrder: "Block the red hoist, split the remaining fly into yellow and green halves, and place the star last.",
  mistake: "Typical failures swap the green and yellow levels, widen the hoist to half the flag, or move the star into the fly.",
  history: "Guinea-Bissau adopted the flag at independence in 1973, using colours and the black star associated with the liberation movement.",
  scoringPriority: "The hoist width and two fly rectangles dominate the comparison, while the lone star supplies a compact placement test.",
  officialTitle: "About Guinea-Bissau and its national symbols",
  officialPublisher: "Presidency of the Republic of Guinea-Bissau",
  officialUrl: "https://www.presidencia.gw/en/sobre-a-guin%C3%A9-bissau-1",
  relatedSlugs: ["benin", "ghana", "sao-tome-and-principe"],
});

export const centralAfricanRepublicFlagPage = makeWaveGGuide({
  slug: "central-african-republic",
  code: "cf",
  country: "Central African Republic",
  keyword: "Central African flag",
  secondaryKeywords: ["Central African Republic flag drawing", "four band red stripe flag", "yellow star flag", "Central African flag proportions"],
  title: "Central African Flag Drawing Guide, Four Bands and Red Stripe",
  description: "Draw the Central African flag from memory and learn its four horizontal bands, central red stripe, yellow star, proportions, history, errors, and scoring.",
  palette: "Blue, white, green, yellow, red, and a second yellow accent form the complete national composition.",
  layout: "Four equal horizontal bands are crossed by one narrow red vertical stripe through the exact centre.",
  anchor: "A yellow five-point star sits near the upper hoist inside the blue band, away from the red centre stripe.",
  ratio: "The flag is commonly shown at three-to-five, with four equal horizontal quarters and a substantially narrower vertical band.",
  officialRule: "The constitutional description lists the blue, white, green, and yellow bands crossed perpendicularly by red, plus the yellow star.",
  measurement: "Quarter the height first, mark the vertical midpoint, keep the red stripe narrow, and centre the star within the upper-hoist blue area.",
  memoryCue: "Recall four coloured floors pierced by one red lift shaft, with a yellow star in the top-left room.",
  comparison: "Mauritius uses four horizontal colours but has no central vertical stripe or upper-hoist star.",
  drawingOrder: "Fill the four bands from top to bottom, overlay the red centre stripe, and add the star only after both grids are stable.",
  mistake: "Frequent errors reorder the four bands, place the red bar at the hoist, centre the star on the whole flag, or omit the white band.",
  history: "The design was created by Barthélemy Boganda and adopted in 1958 as the territory moved toward independence.",
  scoringPriority: "Every horizontal boundary and the full-height red stripe changes a large area, so grid alignment comes before star refinement.",
  officialTitle: "Constitution of the Central African Republic",
  officialPublisher: "Government of the Central African Republic",
  officialUrl: "https://paris.diplomatie.gouv.cf/sites/paris/files/2023-07/Nouvelle-Constitution_RCA_Bonne-Version_2023.pdf",
  relatedSlugs: ["mauritius", "cameroon", "chad"],
});

export const saoTomeAndPrincipeFlagPage = makeWaveGGuide({
  slug: "sao-tome-and-principe",
  code: "st",
  country: "São Tomé and Príncipe",
  keyword: "Sao Tome flag",
  secondaryKeywords: ["São Tomé and Príncipe flag drawing", "two black stars flag", "red triangle green yellow flag", "Sao Tome flag proportions"],
  title: "Sao Tome Flag Drawing Guide, Red Triangle and Two Stars",
  description: "Draw the Sao Tome flag from memory and learn its green-yellow-green bands, red hoist triangle, two black stars, proportions, history, errors, and scoring.",
  palette: "Green frames a wider yellow centre band, while red and black provide the triangle and stars.",
  layout: "Three horizontal bands use a two-three-two rhythm, and a red triangle projects from the hoist across all three.",
  anchor: "Two black five-point stars share the yellow centre band beyond the triangle.",
  ratio: "The official design uses a one-to-two rectangle, with the middle yellow band one and a half times the height of each green band.",
  officialRule: "The presidency's national-symbol description fixes green end bands, a wider yellow centre, two black stars, and a scarlet hoist triangle.",
  measurement: "Mark both unequal band boundaries, aim the triangle point at the vertical centre, and space the two stars evenly in the remaining yellow area.",
  memoryCue: "Remember two green islands around a yellow equator, two black stars, and one red arrow entering from the hoist.",
  comparison: "Togo uses repeated green and yellow stripes plus one canton star; São Tomé and Príncipe uses three bands, two stars, and a red triangle.",
  drawingOrder: "Build the green-yellow-green bands, overlay the red hoist triangle, then align the two black stars on the centre band.",
  mistake: "Common errors make all bands equal, draw one star, place the stars vertically, or let the triangle stop before the centre line.",
  history: "São Tomé and Príncipe adopted the national flag at independence in 1975 after using a closely related liberation-movement design.",
  scoringPriority: "The wider yellow band and red triangle govern large regions, while the paired stars test count and horizontal spacing.",
  officialTitle: "National flag of São Tomé and Príncipe",
  officialPublisher: "Presidency of the Democratic Republic of São Tomé and Príncipe",
  officialUrl: "https://presidencia.st/index.php/en/presidency-of-the-republic/national-symbols/national-flag?print=1&tmpl=component",
  relatedSlugs: ["togo", "ghana", "guinea-bissau"],
});
