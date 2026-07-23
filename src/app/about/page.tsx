import type { Metadata } from "next";
import Link from "next/link";

import { ContentPage } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "About Vexle - Daily Flag Drawing Game",
  description:
    "Vexle is a browser-based daily flag drawing game built for visual geography, memory practice, and quick daily play.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <ContentPage active="about" title="About Vexle - Daily Flag Drawing Game">
      <p><strong>Last updated:</strong> July 23, 2026.</p>
      <h2>A Visual Geography Challenge</h2>
      <p>
        Vexle is a browser-based daily flag drawing game. Each puzzle gives you a flag to study, then
        challenges you to redraw it from memory before revealing the official answer.
      </p>
      <p>
        The game is made for players who enjoy flags, geography, design details, and short memory challenges.
        Vexle keeps the experience simple: play in your browser, draw with clear tools, compare your result,
        and come back for a new challenge.
      </p>
      <h2>What We Care About</h2>
      <p>
        Vexle is designed to make flag learning more visual and active. Instead of only guessing a country
        name, you notice proportions, color placement, symbols, and the small details that make a
        flag recognizable.
      </p>
      <p>
        We aim to keep Vexle lightweight, accessible, and easy to play without an account. The site is built
        around quick daily play rather than complicated progression systems.
      </p>
      <p>
        Explore the complete <Link href="/flags">country flag drawing practice</Link>, or learn how
        Vexle works as a <Link href="/flag-drawing-website">browser-based flag drawing website</Link>.
      </p>
      <h2>How the Flag Guides Are Published</h2>
      <p>
        Vexle publishes and maintains the country flag practice guides on this website. Every published guide
        must contain country-specific learning material, a playable memory challenge, source links, a recorded
        author and review role, and a review date. The publication checks also reject duplicate titles,
        duplicate descriptions, unsupported countries, missing primary sources, and heavily shared copy between
        guides.
      </p>
      <p>
        Source links are shown on the relevant guide so readers can inspect the underlying government,
        institutional, or vexillological material. Review labels describe Vexle&apos;s internal editorial workflow;
        they do not imply government approval, third-party endorsement, or affiliation with the country
        discussed.
      </p>
      <h2>Accuracy, Models, and Corrections</h2>
      <p>
        The drawing game uses normalized flag models for visual comparison. Those models are learning and
        scoring references, not official manufacturing specifications. Detailed emblems may use a documented
        simplified model, and political status, names, colors, or official construction rules can change.
      </p>
      <p>
        If a guide or model appears inaccurate, use the <Link href="/contact">flag correction route</Link> and
        include a reliable source. Corrections are checked against the affected content and model version before
        publication.
      </p>
    </ContentPage>
  );
}
