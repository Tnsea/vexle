import { FlagThumbnail } from "@/components/FlagThumbnail";

interface ConstructionLesson {
  foundation: string;
  placement: string;
  checkpoint: string;
}

const featuredConstructionLessons: Readonly<Record<string, ConstructionLesson>> = {
  br: {
    foundation: "Fill the field green, then centre a wide yellow diamond without touching the frame.",
    placement: "Place the blue globe inside the diamond and keep its centre slightly below the visual middle.",
    checkpoint: "Check green corner space, diamond symmetry, and globe scale before motto-band detail.",
  },
  ca: {
    foundation: "Build red hoist and fly panels around one broad white central field.",
    placement: "Centre the maple leaf on the white field with its stem aimed straight down.",
    checkpoint: "Compare the two red panels and preserve clear white space around every leaf point.",
  },
  ch: {
    foundation: "Begin with the official square red format, while noting Vexle uses a shared practice frame.",
    placement: "Cross two equal-thickness white bars at the centre without reaching an edge.",
    checkpoint: "Read the four red end gaps and keep all projecting arms balanced.",
  },
  de: {
    foundation: "Split the frame into three equal horizontal bands.",
    placement: "Fill black at the top, red in the middle, and gold at the bottom.",
    checkpoint: "Verify full-width edges and equal band heights before refining colour.",
  },
  dk: {
    foundation: "Fill the field red and mark a vertical guide left of centre.",
    placement: "Add one continuous white horizontal bar and a matching vertical bar.",
    checkpoint: "Keep the cross edge-to-edge, left-shifted, and consistent in thickness.",
  },
  es: {
    foundation: "Set two narrow red bands around a yellow centre that is twice as high.",
    placement: "Place the simplified arms toward the hoist inside the yellow band.",
    checkpoint: "Protect the 1:2:1 band rhythm before spending time on the emblem.",
  },
  fi: {
    foundation: "Fill the field white and mark the cross intersection toward the hoist.",
    placement: "Draw a blue horizontal bar and vertical bar with one shared thickness.",
    checkpoint: "Compare the shorter left fields with the longer right fields.",
  },
  fr: {
    foundation: "Mark two vertical boundaries to create three equal fields.",
    placement: "Fill blue from the hoist, keep white in the centre, and place red at the fly.",
    checkpoint: "Read the order left to right and correct boundary drift before shade.",
  },
  gb: {
    foundation: "Start with the blue field and the broad white diagonal and upright cross layers.",
    placement: "Add the narrower red diagonals and the central red upright cross in the correct offsets.",
    checkpoint: "Check asymmetric diagonal edging and preserve visible white around every red layer.",
  },
  gr: {
    foundation: "Divide the field into nine equal alternating blue and white horizontal stripes.",
    placement: "Add a blue canton whose white cross aligns cleanly with the stripe system.",
    checkpoint: "Count all nine stripes and verify both white cross arms before reveal.",
  },
  ie: {
    foundation: "Divide the frame into three equal vertical fields.",
    placement: "Fill green at the hoist, preserve white in the centre, and place orange at the fly.",
    checkpoint: "Use the outer-edge order to avoid reversing the design into Côte d’Ivoire.",
  },
  in: {
    foundation: "Build equal saffron, white, and green horizontal bands.",
    placement: "Centre the navy Ashoka Chakra in the white band without enlarging it into adjacent colours.",
    checkpoint: "Secure band order and wheel scale before judging spoke detail.",
  },
  it: {
    foundation: "Mark three equal vertical fields before adding colour.",
    placement: "Fill green at the hoist, leave white in the centre, and place red at the fly.",
    checkpoint: "Check equal widths and distinguish the green start from France's blue.",
  },
  jp: {
    foundation: "Begin with an uninterrupted white field.",
    placement: "Centre one red disc and judge its diameter against the flag height.",
    checkpoint: "Compare the four white margins; unequal space reveals drift immediately.",
  },
  nl: {
    foundation: "Divide the frame into three equal horizontal bands.",
    placement: "Fill red at the top, white in the middle, and blue at the bottom.",
    checkpoint: "Keep the order separate from Russia and the blue distinct from Luxembourg.",
  },
  no: {
    foundation: "Fill the field red and draw a broad white Nordic cross toward the hoist.",
    placement: "Nest a narrower blue cross inside the white layer.",
    checkpoint: "Preserve an even white border and one shared thickness around the blue.",
  },
  pl: {
    foundation: "Split the frame once at half height.",
    placement: "Keep the upper field white and fill the lower field red.",
    checkpoint: "Verify the order before colour; reversing it creates a different national design.",
  },
  se: {
    foundation: "Fill the field blue and mark the vertical cross bar left of centre.",
    placement: "Add yellow horizontal and vertical bars with the same thickness.",
    checkpoint: "Check the shorter hoist fields, longer fly fields, and official offset relationship.",
  },
  ua: {
    foundation: "Split the frame once into two equal horizontal fields.",
    placement: "Fill blue above and yellow below with a clean full-width boundary.",
    checkpoint: "Protect equal area and avoid adding gradients, emblems, or a white separator.",
  },
  us: {
    foundation: "Establish thirteen alternating horizontal stripes before drawing the canton.",
    placement: "Place the blue canton over the upper hoist stripes, then add the structured star field.",
    checkpoint: "Count stripe rhythm and canton coverage before refining individual stars.",
  },
};

export function FlagConstructionLesson({
  code,
  country,
}: {
  code: string;
  country: string;
}) {
  const lesson = featuredConstructionLessons[code];
  if (!lesson) return null;
  const steps = [
    ["01", "Foundation", lesson.foundation],
    ["02", "Placement", lesson.placement],
    ["03", "Checkpoint", lesson.checkpoint],
  ] as const;

  return (
    <section
      className="border-t border-base-content/20 py-10 sm:py-14"
      aria-labelledby="construction-storyboard-title"
    >
      <div className="grid gap-7 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">
            Animated construction lesson
          </p>
          <h2 id="construction-storyboard-title" className="mt-2 font-serif text-3xl leading-tight sm:text-4xl">
            A {country} Flag Construction Storyboard
          </h2>
          <p className="mt-4 leading-7 text-base-content/75">
            Watch the reference resolve, then use the three checkpoints without looking back.
            Motion pauses automatically for visitors who prefer reduced animation.
          </p>
          <div className="flag-construction-frame mt-6" aria-hidden="true">
            <FlagThumbnail
              code={code}
              country={country}
              className="flag-construction-preview"
              ariaLabel=""
            />
            <span className="flag-construction-scan" />
          </div>
        </div>
        <ol className="list border-y border-base-content/20 bg-base-100">
          {steps.map(([number, label, copy]) => (
            <li key={number} className="list-row rounded-none border-b border-base-content/15 last:border-b-0">
              <span className="font-serif text-3xl text-base-content/40" aria-hidden="true">{number}</span>
              <div className="list-col-grow">
                <h3 className="font-bold">{label}</h3>
                <p className="mt-1 leading-6 text-base-content/70">{copy}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
