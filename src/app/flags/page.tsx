import type { Metadata } from "next";
import Link from "next/link";

import { FlagGame } from "@/components/FlagGame";
import { FlagThumbnail } from "@/components/FlagThumbnail";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Flag Drawing – Draw Country Flags Online | Vexle",
  description:
    "Try free flag drawing online with Vexle. Choose a country, draw its flag from memory, reveal the answer, compare your score, and practice more flags.",
  alternates: { canonical: `${SITE_URL}/flags` },
  openGraph: {
    title: "Flag Drawing – Draw Country Flags Online | Vexle",
    description:
      "Choose a country or start a random flag drawing challenge, then reveal the real flag and compare your Vexle accuracy score.",
    url: `${SITE_URL}/flags`,
    type: "website",
  },
};

const launchCountries = [
  { code: "fr", country: "France", pattern: "Vertical tricolor", difficulty: "Easy" },
  { code: "de", country: "Germany", pattern: "Horizontal tricolor", difficulty: "Easy" },
  { code: "it", country: "Italy", pattern: "Vertical tricolor", difficulty: "Easy" },
  { code: "ie", country: "Ireland", pattern: "Vertical tricolor", difficulty: "Easy" },
  { code: "nl", country: "Netherlands", pattern: "Horizontal tricolor", difficulty: "Easy" },
  { code: "jp", country: "Japan", pattern: "Centered disc", difficulty: "Easy" },
  { code: "bd", country: "Bangladesh", pattern: "Offset disc", difficulty: "Medium" },
  { code: "se", country: "Sweden", pattern: "Nordic cross", difficulty: "Medium" },
  { code: "cz", country: "Czechia", pattern: "Triangle and bands", difficulty: "Medium" },
  { code: "ng", country: "Nigeria", pattern: "Vertical tricolor", difficulty: "Easy" },
] as const;

const faqs = [
  {
    question: "Can I do flag drawing online for free?",
    answer:
      "Yes. The Vexle drawing canvas, reveal, comparison, and practice rounds are free to use in a modern browser. You can begin without an account or download. Select a country above or let Vexle choose a random prompt, then use the tools beside the canvas.",
  },
  {
    question: "Which country flag should a beginner draw first?",
    answer:
      "Japan is a clear first exercise because it reduces the composition to a field and a disc. France and Germany teach equal-width bands, while Sweden introduces alignment through a cross. Begin with the largest regions before worrying about exact proportions.",
  },
  {
    question: "Does Vexle show the answer before I draw?",
    answer:
      "No. The country name is visible, but the reference stays hidden until you choose Reveal & compare. That small constraint turns copying into a memory exercise. If you get stuck in practice mode, a spoiler-safe shape hint describes structure without showing color positions.",
  },
  {
    question: "How is my drawing scored?",
    answer:
      "Vexle compares your submitted canvas with its structural model of the selected flag and returns an accuracy percentage, grade, and breakdown. Large color regions, placement, and proportions matter more than artistic polish. Some complex emblems are intentionally represented by a structural model, which the interface labels before you submit.",
  },
  {
    question: "Can I use a phone or tablet?",
    answer:
      "Yes. The canvas accepts touch, pen, trackpad, and mouse input. On a small screen, use shapes and fill for broad regions, then switch to the brush for corrections. Undo and clear remain available, and there is no app installation requirement.",
  },
] as const;

const sectionClass = "border-t border-base-content/25 py-12 sm:py-16";

export default async function FlagsPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string | string[] }>;
}) {
  const requestedCountry = (await searchParams).country;
  const requestedCode = Array.isArray(requestedCountry) ? requestedCountry[0] : requestedCountry;
  const selectedCountry =
    launchCountries.find((country) => country.code === requestedCode) ?? null;

  const structuredData = createSchemaGraph([
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/flags#application`,
      name: "Vexle Flag Drawing",
      url: `${SITE_URL}/flags`,
      applicationCategory: "GameApplication",
      operatingSystem: "Web Browser",
      browserRequirements: "Requires a modern browser with Canvas support.",
      isAccessibleForFree: true,
      description: "Choose a country, draw its flag from memory, reveal it, and compare a score.",
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Drawing", path: "/flags" },
    ]),
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/flags#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="flags" />
      <main id="main-content" className="mx-auto w-[min(1180px,calc(100vw-32px))] pb-16">
        <article data-editorial="flag-drawing">
          <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb">
            <ul>
              <li><Link href="/">Home</Link></li>
              <li aria-current="page">Flag Drawing</li>
            </ul>
          </nav>

          <header className="hero min-h-0 border border-base-content bg-base-100">
            <div className="hero-content grid w-full max-w-none items-stretch gap-5 px-4 py-6 sm:gap-8 sm:px-5 sm:py-9 lg:grid-cols-[1.25fr_0.75fr] lg:px-10 lg:py-12">
              <div className="max-w-3xl">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-base-content/60">
                  Free browser practice · No account required
                </p>
                <h1 className="font-serif text-[2.2rem] leading-[0.98] sm:text-6xl lg:text-7xl">
                  Flag Drawing – Draw Country Flags From Memory
                </h1>
                <p className="mt-4 max-w-2xl text-base text-base-content/75 sm:mt-6 sm:text-lg">
                  Turn flag drawing into a short visual-memory challenge. Choose a real country,
                  rebuild its design on a blank canvas, then reveal the reference and see how close
                  you came. Vexle works in your browser with touch, pen, trackpad, or mouse.
                </p>
              </div>

              <div className="card border border-base-content/25 bg-base-200 shadow-none">
                <div className="card-body gap-3 p-4 sm:gap-4 sm:p-6">
                  <h2 className="card-title font-serif text-xl sm:text-2xl">Start a Flag Drawing Online</h2>
                  <p className="text-sm text-base-content/70">
                    Pick one of ten launch countries, or let the practice mode surprise you.
                  </p>
                  <form action="/flags/" method="get" className="grid gap-2 sm:gap-3">
                    <label className="font-bold" htmlFor="country">Choose a country</label>
                    <select
                      className="select w-full border-base-content/40 bg-base-100"
                      id="country"
                      name="country"
                      defaultValue={selectedCountry?.code ?? "jp"}
                    >
                      {launchCountries.map((country) => (
                        <option key={country.code} value={country.code}>{country.country}</option>
                      ))}
                    </select>
                    <button className="btn btn-primary" type="submit">Draw the selected flag</button>
                  </form>
                  <a className="btn btn-outline" href="#drawing-studio">Start a random challenge</a>
                </div>
              </div>
            </div>
          </header>

          <section className="py-10" id="drawing-studio" aria-labelledby="drawing-studio-title">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">Interactive studio</p>
                <h2 id="drawing-studio-title" className="mt-2 font-serif text-3xl sm:text-4xl">
                  {selectedCountry
                    ? `${selectedCountry.country} Flag Drawing Challenge`
                    : "Try a Random Flag Drawing Challenge"}
                </h2>
              </div>
              <span className="badge badge-outline h-auto px-3 py-2">Answer hidden until reveal</span>
            </div>
            <div className="alert alert-soft mb-5 border-base-content/25" role="note">
              <span>
                Read the country prompt, make your first mark, and use Reveal &amp; compare when you
                are ready. Your result includes an accuracy score and grade.
              </span>
            </div>
            <span hidden data-density-marker="game-start" />
            <FlagGame practice={{ initialFlagCode: selectedCountry?.code }} />
            <span hidden data-density-marker="game-end" />
          </section>

          <section className={sectionClass} aria-labelledby="choose-country-title">
            <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
              <div className="max-w-md">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">Ten starting points</p>
                <h2 id="choose-country-title" className="mt-2 font-serif text-4xl">Choose a Country Flag to Draw</h2>
                <p className="mt-4 text-base-content/75">
                  A useful flag drawing session starts with the right amount of structure. The list
                  moves from bands and a centered disc to crosses, triangles, diagonals, and layered
                  geometry. Every Draw action opens that challenge on this page; no unpublished or
                  duplicate country URL is created.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {launchCountries.map((country) => (
                  <article key={country.code} className="card border border-base-content/25 bg-base-100 shadow-none">
                    <figure className="px-4 pt-4">
                      <FlagThumbnail code={country.code} country={country.country} />
                    </figure>
                    <div className="card-body gap-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="card-title text-lg">{country.country}</h3>
                        <span className="badge badge-ghost">{country.difficulty}</span>
                      </div>
                      <p className="text-sm text-base-content/65">{country.pattern}</p>
                      <div className="card-actions mt-2">
                        <Link className="btn btn-sm btn-outline w-full" href={`/flags/?country=${country.code}#drawing-studio`}>
                          Draw {country.country}
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="how-it-works-title">
            <h2 id="how-it-works-title" className="font-serif text-4xl">How Flag Drawing on Vexle Works</h2>
            <p className="mt-4 max-w-3xl text-base-content/75">
              Vexle removes the reference image during the attempt, so the activity tests recall
              instead of tracing. The country name is the prompt. You decide which colors, regions,
              and proportions belong on the canvas, and the answer appears only after submission.
              That makes each round quick enough for play but specific enough to teach visual structure.
            </p>
            <ul className="steps steps-vertical mt-8 w-full lg:steps-horizontal">
              <li className="step step-neutral" data-content="1">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Choose</h3>
                  <p className="mt-2 text-sm text-base-content/70">Select a country above or begin with a random prompt. The correct design stays hidden.</p>
                </div>
              </li>
              <li className="step step-neutral" data-content="2">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Draw</h3>
                  <p className="mt-2 text-sm text-base-content/70">Block in the largest regions first, then add crosses, discs, stars, or smaller corrections.</p>
                </div>
              </li>
              <li className="step step-neutral" data-content="3">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Reveal</h3>
                  <p className="mt-2 text-sm text-base-content/70">Compare both images, read the score breakdown, and repeat while the pattern is fresh.</p>
                </div>
              </li>
            </ul>
          </section>

          <section className={sectionClass} aria-labelledby="tools-title">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h2 id="tools-title" className="font-serif text-4xl">Free Flag Drawing Tools</h2>
                <p className="mt-4 text-base-content/75">
                  The flag drawing workspace includes a brush for flexible edges, rectangles and
                  lines for bands, circles for discs, a star tool, flood fill, an eraser, and size
                  controls. Undo and redo let you test placement without restarting. Clear resets
                  the whole canvas when the composition has gone in the wrong direction.
                </p>
                <p className="mt-4 text-base-content/75">
                  Start with shapes whenever the design is geometric. A rectangle usually produces
                  cleaner bands than a wide brush, while fill handles large fields quickly. The
                  brush is most useful for small repairs. This simple order keeps the exercise about
                  remembering the flag rather than wrestling with a complicated editor.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Available drawing tools">
                {[
                  ["Brush", "Flexible corrections"],
                  ["Shapes", "Bands and geometry"],
                  ["Fill", "Fast color fields"],
                  ["Eraser", "Small cleanups"],
                  ["Undo", "Reverse a change"],
                  ["Clear", "Restart the canvas"],
                ].map(([name, detail]) => (
                  <div key={name} className="card border border-base-content/25 bg-base-200 shadow-none">
                    <div className="card-body p-4">
                      <h3 className="font-bold">{name}</h3>
                      <p className="text-sm text-base-content/65">{detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="easy-flags-title">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h2 id="easy-flags-title" className="font-serif text-4xl">Easy Flags for Flag Drawing Practice</h2>
                <p className="mt-4 text-base-content/75">
                  Japan is a strong first flag drawing because a single disc teaches centering and
                  scale. France and Germany introduce three equal regions in different directions.
                  Sweden adds a cross whose position is deliberately offset, so it trains both
                  proportion and alignment without requiring a detailed emblem.
                </p>
              </div>
              <div>
                <p className="text-base-content/75">
                  Do not judge an easy flag only by its color count. Two-color designs can be
                  difficult when a disc is too large or a cross drifts toward the middle. Treat the
                  first attempt as a diagnosis: reveal, identify the largest mismatch, and repeat
                  once. For a guided sequence, open the free{" "}
                  <Link className="link font-bold" href="/flags/#drawing-studio">interactive drawing studio</Link>,
                  which connects repeated Draw and Reveal practice.
                </p>
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="patterns-title">
            <h2 id="patterns-title" className="font-serif text-4xl">Practice Flag Drawing by Pattern</h2>
            <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {[
                ["Bands", "France and Germany teach direction, order, and equal spacing before details enter the picture."],
                ["Crosses", "Sweden makes placement more important than the number of colors."],
                ["Discs", "Japan and Bangladesh train centering, scale, and offset placement inside larger fields."],
                ["Triangles", "Czechia develops angled structure while preserving two horizontal bands."],
              ].map(([name, copy]) => (
                <article key={name} className="card border border-base-content/25 bg-base-100 shadow-none">
                  <div className="card-body p-5">
                    <h3 className="card-title font-serif text-2xl">{name}</h3>
                    <p className="text-sm text-base-content/70">{copy}</p>
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-6 max-w-3xl text-base-content/75">
              Pattern-based flag drawing helps one lesson transfer to the next country. Once you can
              estimate thirds, every tricolor becomes easier to organize. Once you understand an
              offset cross, related Nordic structures become easier to recall. The{" "}
              <Link className="link font-bold" href="/flag-drawing-website/">flag drawing website guide</Link>{" "}
              explains how this repeated practice works without replacing the open country selector.
            </p>
          </section>

          <section className={sectionClass} aria-labelledby="memory-title">
            <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <h2 id="memory-title" className="font-serif text-4xl">Improve Your Flag Memory</h2>
                <p className="mt-4 text-base-content/75">
                  Memory improves when you retrieve an image before seeing it again. During flag
                  drawing, describe the structure to yourself: three vertical bands, a left-shifted
                  cross, or a centered disc. Draw the largest field, place the main division, then
                  check color order. That verbal plan reduces guessing and gives you something
                  concrete to correct after the reveal.
                </p>
                <p className="mt-4 text-base-content/75">
                  Short repetition works better than polishing one canvas indefinitely. Complete a
                  round, examine the comparison, and retry only the weakest relationship. Return on
                  another day with the{" "}
                  <Link className="link font-bold" href="/">daily Vexle flag</Link> to test whether the
                  pattern stayed in memory without advance preparation.
                </p>
              </div>
              <aside className="card border border-base-content bg-neutral text-neutral-content shadow-none">
                <div className="card-body p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-65">Memory routine</p>
                  <ol className="mt-2 list-decimal space-y-3 pl-5 text-sm">
                    <li>Name the main pattern.</li>
                    <li>Place the largest regions.</li>
                    <li>Check color order and alignment.</li>
                    <li>Reveal, compare, and repeat one correction.</li>
                  </ol>
                  <div className="card-actions mt-3">
                    <a className="btn btn-outline border-neutral-content text-neutral-content" href="#drawing-studio">Return to the canvas</a>
                  </div>
                </div>
              </aside>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="scoring-title">
            <h2 id="scoring-title" className="font-serif text-4xl">How Vexle Scores a Flag Drawing</h2>
            <div className="mt-5 grid gap-5 lg:grid-cols-3">
              <p className="text-base-content/75">
                When you reveal, Vexle sends the finished canvas to its scoring service and compares
                it with the displayed structural model. The percentage summarizes overall visual
                similarity; the grade provides a faster label for the same attempt.
              </p>
              <p className="text-base-content/75">
                Score details separate major issues so you can see whether color coverage, placement,
                or structure needs work. The system rewards recognizable regions rather than artistic
                texture, so a neat geometric plan is usually more useful than decorative brushwork.
              </p>
              <p className="text-base-content/75">
                Complex national emblems may use a simplified structural model. Vexle labels those
                rounds before submission, and scoring follows the model shown after reveal. Use the
                result as practice feedback, not as a claim of official artistic certification.
              </p>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="examples-title">
            <h2 id="examples-title" className="font-serif text-4xl">Flag Drawing Examples and Ideas</h2>
            <p className="mt-4 max-w-3xl text-base-content/75">
              These reference previews show three useful progressions: centered geometry, repeated
              bands, and an offset cross. Try each from memory before looking back at the image. The
              goal is not to copy a polished illustration; it is to notice which relationships your
              mind kept and which ones disappeared.
            </p>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {[
                ["jp", "Japan", "Use the disc to practise scale and centering."],
                ["fr", "France", "Use three equal bands to practise color order."],
                ["se", "Sweden", "Use the cross to practise offset alignment."],
              ].map(([code, country, caption]) => (
                <figure key={code} className="card border border-base-content/25 bg-base-100 shadow-none">
                  <div className="p-4 pb-0"><FlagThumbnail code={code} country={country} /></div>
                  <figcaption className="p-4 text-sm text-base-content/70"><strong>{country}:</strong> {caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section className={sectionClass} id="faq" aria-labelledby="faq-title">
            <h2 id="faq-title" className="font-serif text-4xl">Flag Drawing FAQ</h2>
            <div className="mt-7 grid gap-x-10 gap-y-7 lg:grid-cols-2">
              {faqs.map((faq) => (
                <article key={faq.question}>
                  <h3 className="text-lg font-bold">{faq.question}</h3>
                  <p className="mt-2 text-base-content/75">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="border border-base-content bg-base-100 px-5 py-9 sm:px-9" aria-labelledby="final-cta-title">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">One more round</p>
                <h2 id="final-cta-title" className="mt-2 font-serif text-4xl">Start Your Next Flag Drawing</h2>
                <p className="mt-3 text-base-content/75">
                  Choose a country for deliberate practice or return to the studio for a random test.
                  If you are evaluating the product itself, read about the{" "}
                  <Link className="link font-bold" href="/flag-drawing-website/">browser-based flag drawing website</Link>.
                </p>
              </div>
              <a className="btn btn-neutral" href="#drawing-studio">Draw another country</a>
            </div>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
