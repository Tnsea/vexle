import type { Metadata } from "next";
import Link from "next/link";

import { FlagGame } from "@/components/FlagGame";
import { FlagThumbnail } from "@/components/FlagThumbnail";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { flagCountryPath } from "@/lib/flag-catalog";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Flag Drawing Website – Draw Country Flags Online | Vexle",
  description:
    "Use Vexle as a free flag drawing website for real country flags. Draw from memory in your browser, reveal the answer, compare your score, and practice more flags.",
  alternates: { canonical: `${SITE_URL}/flag-drawing-website/` },
  openGraph: {
    title: "Flag Drawing Website for Country Flag Practice | Vexle",
    description:
      "Try a country flag drawing in your browser, reveal the real design, compare your accuracy, and continue through the Vexle flag library.",
    url: `${SITE_URL}/flag-drawing-website/`,
    type: "website",
  },
};

const faqs = [
  {
    question: "Is this flag drawing website free?",
    answer:
      "Yes. This flag drawing website lets you use the quick demo and the full country practice hub without paying, installing an app, or creating an account. Vexle may offer account features for carrying progress between devices, but an account is not required to draw, reveal, or receive a basic score.",
  },
  {
    question: "Can I design a fictional or custom flag here?",
    answer:
      "No. Vexle is built around recalling existing country flags. It does not provide logo uploads, free-form canvas dimensions, vector export, print ordering, or a template marketplace. If your goal is geography practice or visual-memory play, open the complete country challenge library.",
  },
  {
    question: "What devices and browsers can I use?",
    answer:
      "A current browser with Canvas support is enough. The controls accept a mouse, trackpad, touchscreen, or compatible pen, and the layout adapts to desktop, tablet, and mobile widths. Nothing needs to be downloaded before the first round.",
  },
  {
    question: "Does Vexle use AI to judge my picture?",
    answer:
      "The current scoring path is deterministic rather than a generative AI art judge. It compares the submitted canvas with Vexle's stored flag model and returns repeatable similarity feedback. For flags with detailed emblems, the interface may label a simplified structural model before scoring.",
  },
  {
    question: "What happens to my drawing after I submit it?",
    answer:
      "On this flag drawing website, the drawing is sent to the Vexle server so the result can be scored and saved to the anonymous browser session used by the game. Public sharing is optional. The site does not require your name or email for the basic demo, and analytics should not contain the drawing bitmap itself.",
  },
] as const;

const sectionClass = "border-t border-base-content/25 py-12 sm:py-16";

export default function FlagDrawingWebsitePage() {
  const structuredData = createSchemaGraph([
    {
      "@type": ["WebPage", "WebApplication"],
      "@id": `${SITE_URL}/flag-drawing-website/#application`,
      name: "Vexle Flag Drawing Website",
      url: `${SITE_URL}/flag-drawing-website/`,
      applicationCategory: "GameApplication",
      operatingSystem: "Web Browser",
      browserRequirements: "Requires a modern browser with Canvas support.",
      isAccessibleForFree: true,
      description: "A browser tool for drawing real country flags from memory and comparing a score.",
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Drawing Website", path: "/flag-drawing-website/" },
    ]),
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/flag-drawing-website/#faq`,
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
      <SiteHeader active="website" />
      <main id="main-content" className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-16">
        <article data-editorial="flag-drawing-website">
          <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb">
            <ul>
              <li><Link href="/">Home</Link></li>
              <li aria-current="page">Flag Drawing Website</li>
            </ul>
          </nav>

          <header className="hero min-h-0 border border-base-content bg-base-100">
            <div className="hero-content grid w-full max-w-none gap-5 px-4 py-6 sm:gap-8 sm:px-5 sm:py-9 lg:grid-cols-[1.25fr_0.75fr] lg:px-10 lg:py-12">
              <div>
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-base-content/60">
                  Free · Browser-based · No login to start
                </p>
                <h1 className="max-w-4xl font-serif text-[2.2rem] leading-[0.98] sm:text-6xl lg:text-7xl">
                  A Flag Drawing Website for Country Flags
                </h1>
                <p className="mt-4 max-w-3xl text-base text-base-content/75 sm:mt-6 sm:text-lg">
                  Vexle is a flag drawing website for people who want to rebuild real country flags
                  from memory. Try the working Japan challenge below, reveal the correct design,
                  compare your score, and continue into the full country library. There is no app to
                  install and no account gate before the canvas.
                </p>
              </div>
              <aside className="card border border-base-content/25 bg-base-200 shadow-none">
                <div className="card-body gap-3 p-4 sm:gap-4 sm:p-6">
                  <span className="badge badge-outline">Country-memory tool</span>
                  <h2 className="card-title font-serif text-xl sm:text-2xl">Try the Flag Drawing Website</h2>
                  <p className="text-sm text-base-content/70">
                    Start with one fixed demo, or skip directly to country selection and random practice.
                  </p>
                  <a className="btn btn-primary" href="#quick-demo">Try the Japan demo</a>
                  <Link className="btn btn-outline" href="/flags">Browse all flag drawings</Link>
                </div>
              </aside>
            </div>
          </header>

          <section className="py-10" id="quick-demo" aria-labelledby="demo-title">
            <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">Working quick demo</p>
                <h2 id="demo-title" className="mt-2 font-serif text-3xl sm:text-4xl">Draw Japan Before You See It</h2>
                <p className="mt-3 max-w-3xl text-base-content/75">
                  This is the real Vexle canvas and scoring path, not a video or decorative mockup.
                  Use the disc tool, brush, fill, or undo, then reveal when your memory has done its best.
                </p>
              </div>
              <Link className="btn btn-neutral" href="/flags">Open the full flag drawing tool</Link>
            </div>
            <div className="alert alert-soft mb-5 border-base-content/25" role="note">
              <span>
                The reference remains hidden until submission. After the comparison, choose another
                country in the complete practice hub or play today&apos;s challenge.
              </span>
            </div>
            <span hidden data-density-marker="game-start" />
            <FlagGame practice={{ initialFlagCode: "jp", focused: true }} />
            <span hidden data-density-marker="game-end" />
          </section>

          <section className={sectionClass} aria-labelledby="what-it-does-title">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">Product, not a placeholder</p>
                <h2 id="what-it-does-title" className="mt-2 font-serif text-4xl">
                  What You Can Do on This Flag Drawing Website
                </h2>
              </div>
              <div className="space-y-4 text-base-content/75">
                <p>
                  The core task is deliberately simple: read a country name, draw its national flag
                  without looking at the answer, and reveal a side-by-side comparison. The flag drawing
                  website then returns an accuracy percentage, a grade, and a breakdown that helps you
                  identify the biggest structural mismatch.
                </p>
                <p>
                  The full{" "}<Link className="link font-bold" href="/flags">country flag drawing hub</Link>{" "}
                  adds one hundred reviewed country choices and random practice. Packs group related structures
                  into longer sessions, while the homepage supplies one shared Daily prompt. Each path
                  uses the same drawing language, so time spent learning the controls carries across
                  the whole product.
                </p>
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="workflow-title">
            <h2 id="workflow-title" className="font-serif text-4xl">How the Vexle Drawing Website Works</h2>
            <p className="mt-4 max-w-3xl text-base-content/75">
              A useful flag drawing website should make the first round understandable without a
              manual. Vexle keeps the prompt, tools, canvas, reveal action, and result in one continuous
              flow. You can begin with broad geometry, correct an error, and submit without leaving the page.
            </p>
            <ul className="steps steps-vertical mt-8 w-full lg:steps-horizontal">
              <li className="step step-neutral" data-content="1">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Read the country prompt</h3>
                  <p className="mt-2 text-sm text-base-content/70">The name appears while the correct flag remains hidden, preventing accidental copying.</p>
                </div>
              </li>
              <li className="step step-neutral" data-content="2">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Rebuild the structure</h3>
                  <p className="mt-2 text-sm text-base-content/70">Place large fields and bands first, then add the disc, cross, star, or small adjustments.</p>
                </div>
              </li>
              <li className="step step-neutral" data-content="3">
                <div className="max-w-xs py-4 text-left lg:px-4">
                  <h3 className="font-bold">Reveal and continue</h3>
                  <p className="mt-2 text-sm text-base-content/70">Review the reference and score, retry, visit the library, or play the shared Daily round.</p>
                </div>
              </li>
            </ul>
          </section>

          <section className={sectionClass} aria-labelledby="tools-scoring-title">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h2 id="tools-scoring-title" className="font-serif text-4xl">Drawing Tools and Accuracy Scoring</h2>
                <p className="mt-4 text-base-content/75">
                  Brush and eraser controls handle flexible corrections. Rectangles, lines, circles,
                  and stars make common flag geometry faster to place. Flood fill covers a connected
                  field, size controls change the active tool, and undo or redo protects you from a
                  bad move. Clear is available when starting again is simpler than repairing the canvas.
                </p>
                <p className="mt-4 text-base-content/75">
                  Reveal submits the image to Vexle&apos;s deterministic scoring service. The comparison
                  focuses on recognizable color regions, placement, and structure, then returns a
                  percentage and grade. It is feedback for a memory game, not an art-school assessment.
                  Detailed emblems may be represented by a clearly labeled structural model.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3" aria-label="Product capabilities">
                {[
                  ["Shape tools", "Build regular geometry quickly."],
                  ["Touch input", "Draw with a finger or pen."],
                  ["Real reveal", "See both images side by side."],
                  ["Score details", "Find the largest mismatch."],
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

          <section className={sectionClass} aria-labelledby="audience-title">
            <h2 id="audience-title" className="font-serif text-4xl">Who Is This Website For?</h2>
            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <article className="card border border-base-content/25 bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <h3 className="card-title font-serif text-2xl">Geography learners</h3>
                  <p className="text-base-content/70">
                    Retrieval turns a familiar-looking flag into a concrete question about color order,
                    proportion, and symbols. A quick reveal exposes what recognition alone can hide.
                  </p>
                </div>
              </article>
              <article className="card border border-base-content/25 bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <h3 className="card-title font-serif text-2xl">Teachers and families</h3>
                  <p className="text-base-content/70">
                    A short round can open a conversation about countries and visual systems. The
                    basic experience needs no student account, download, public gallery, or social profile.
                  </p>
                </div>
              </article>
              <article className="card border border-base-content/25 bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <h3 className="card-title font-serif text-2xl">Daily puzzle players</h3>
                  <p className="text-base-content/70">
                    The shared Daily gives everyone one prompt, while practice remains open for another
                    round. Results and streaks make repetition measurable without turning it into homework.
                  </p>
                </div>
              </article>
            </div>
            <p className="mt-6 max-w-3xl text-base-content/75">
              The flag drawing website works best for anyone curious about how much of a known image
              they can actually retrieve. You do not need illustration skills: clean blocks, approximate
              proportions, and honest recall are enough to make the comparison useful.
            </p>
          </section>

          <section className={sectionClass} aria-labelledby="boundary-title">
            <div className="alert alert-soft items-start border-base-content/25 p-5 sm:p-7" role="note">
              <div>
                <h2 id="boundary-title" className="font-serif text-4xl">Country Practice, Not a Custom Flag Maker</h2>
                <p className="mt-4 max-w-4xl text-base-content/75">
                  Vexle&apos;s flag drawing website is designed for remembering existing country flags.
                  It is not a service for inventing fictional flags, creating a business logo, uploading
                  brand assets, exporting editable SVG files, ordering a printed banner, or browsing
                  community templates. The blank canvas exists to make recall possible, not to promise
                  a general-purpose design workflow.
                </p>
                <p className="mt-4 max-w-4xl text-base-content/75">
                  That boundary keeps the product focused. Country prompts have known answers, so Vexle
                  can hide the reference, calculate a meaningful comparison, and suggest another practice
                  path. If that is the task you want, continue to{" "}
                  <Link className="link font-bold" href="/flags">browse all country flags</Link>. If you
                  need professional artwork or print production, a dedicated design service will be a better fit.
                </p>
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="devices-title">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h2 id="devices-title" className="font-serif text-4xl">Use Vexle on Desktop, Tablet, or Mobile</h2>
                <p className="mt-4 text-base-content/75">
                  Open the site in a current browser with Canvas support. A mouse or trackpad provides
                  precise control on desktop; touch and compatible pens work on tablets and phones.
                  The workspace reorganizes at smaller widths so the drawing area and controls remain
                  usable. No browser extension or native application is required.
                </p>
              </div>
              <div>
                <p className="text-base-content/75">
                  Basic play starts anonymously. The server creates a session so it can return scores
                  and remember game progress, but the quick demo does not ask for a name, email address,
                  or social login. Sharing is optional. For details about storage and measurement, read
                  the plain-language{" "}<Link className="link font-bold" href="/privacy/">privacy policy</Link>.
                </p>
                <p className="mt-4 text-base-content/75">
                  A responsible flag drawing website should avoid sending drawing bitmaps in analytics
                  events or pretending that anonymous activity is a public profile. Vexle&apos;s product
                  path separates scoring from optional sharing and makes the result visible to the player first.
                </p>
              </div>
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="featured-title">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <h2 id="featured-title" className="font-serif text-4xl">Featured Country Flag Challenges</h2>
                <p className="mt-4 text-base-content/75">
                  The demo proves the interaction with Japan; the full hub handles country discovery.
                  These four examples preview different structures without reproducing the complete directory.
                </p>
              </div>
              <Link className="link font-bold" href="/flags">See the complete flag library</Link>
            </div>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["jp", "Japan", "Centered disc"],
                ["fr", "France", "Vertical tricolor"],
                ["se", "Sweden", "Nordic cross"],
                ["br", "Brazil", "Layered geometry"],
              ].map(([code, country, pattern]) => (
                <article key={code} className="card border border-base-content/25 bg-base-100 shadow-none">
                  <figure className="px-4 pt-4"><FlagThumbnail code={code} country={country} /></figure>
                  <div className="card-body gap-2 p-4">
                    <h3 className="card-title text-lg">{country}</h3>
                    <p className="text-sm text-base-content/65">{pattern}</p>
                    <Link className="btn btn-sm btn-outline mt-2" href={flagCountryPath(code) ?? "/flags"}>
                      Try {country}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="memory-benefit-title">
            <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
              <div>
                <h2 id="memory-benefit-title" className="font-serif text-4xl">Why Draw Flags From Memory?</h2>
                <p className="mt-4 text-base-content/75">
                  Recognition can feel complete even when the details are vague. Drawing forces a
                  stronger kind of retrieval: you must decide where a division begins, which color
                  comes first, and how large the central shape should be. The reveal then gives an
                  immediate correction while your original decision is still easy to remember.
                </p>
                <p className="mt-4 text-base-content/75">
                  Repeating a short challenge later can show whether that correction lasted. Rotate
                  between bands, crosses, discs, and diagonals so the exercise teaches reusable visual
                  patterns as well as individual countries. The{" "}
                  <Link className="link font-bold" href="/flags">country flag guides</Link>{" "}
                  provide deliberate practice, and the{" "}<Link className="link font-bold" href="/">Daily game</Link>{" "}
                  adds a shared prompt every UTC day.
                </p>
              </div>
              <aside className="card border border-base-content bg-neutral text-neutral-content shadow-none">
                <div className="card-body p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-65">A two-minute routine</p>
                  <ol className="mt-2 list-decimal space-y-3 pl-5 text-sm">
                    <li>Name the pattern before touching the canvas.</li>
                    <li>Place the largest region and main division.</li>
                    <li>Reveal before overworking the drawing.</li>
                    <li>Repeat the single weakest relationship.</li>
                  </ol>
                </div>
              </aside>
            </div>
          </section>

          <section className={sectionClass} id="faq" aria-labelledby="faq-title">
            <h2 id="faq-title" className="font-serif text-4xl">Flag Drawing Website FAQ</h2>
            <div className="mt-7 grid gap-x-10 gap-y-7 lg:grid-cols-2">
              {faqs.map((faq) => (
                <article key={faq.question}>
                  <h3 className="text-lg font-bold">{faq.question}</h3>
                  <p className="mt-2 text-base-content/75">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="border border-base-content bg-base-100 px-5 py-9 sm:px-9" aria-labelledby="final-title">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">Ready for more than the demo?</p>
                <h2 id="final-title" className="mt-2 font-serif text-4xl">Open the Full Flag Drawing Website Experience</h2>
                <p className="mt-3 text-base-content/75">
                  Move from one sample to country selection, random practice, pattern variety, and
                  repeatable scores. The complete tool keeps the same controls you just tested and
                  adds the discovery paths intentionally omitted from this focused evaluation page.
                </p>
              </div>
              <Link className="btn btn-neutral" href="/flags">Browse all country flags</Link>
            </div>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
