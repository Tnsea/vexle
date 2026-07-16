import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Vexle Terms of Use - Daily Flag Drawing Game",
  description:
    "Vexle terms of use cover personal gameplay, flag content, service availability, and future online game features.",
  alternates: { canonical: "/terms/" },
};

export default function TermsPage() {
  return (
    <ContentPage active="terms" title="Vexle Terms of Use - Daily Flag Drawing Game">
      <h2>Terms of Use</h2>
      <p>
        Vexle is provided as a browser-based flag drawing game for entertainment, education, and casual daily
        play. By using the website, you agree to use it lawfully and in a way that does not interfere with the
        site or other players.
      </p>
      <p>
        You may play Vexle for personal, non-commercial use. You may share your own scores, drawings, or game
        results, but you should not copy, scrape, reverse engineer, overload, or misuse the website.
      </p>
      <h2>Game Content</h2>
      <p>
        Vexle puzzles are based on flags and related visual references. We work to keep the game useful and
        accurate, but flag designs, names, political status, and related references can change over time or vary
        by source.
      </p>
      <p>
        The game is offered as a casual learning tool and should not be treated as an official government,
        legal, historical, or cartographic reference.
      </p>
      <h2>Availability</h2>
      <p>
        Vexle is provided as is and may change, pause, or stop operating at any time. We may update puzzles,
        gameplay, pages, features, or these terms as the site evolves.
      </p>
      <p>
        We try to keep the site reliable, but we do not guarantee uninterrupted access, perfect accuracy, or
        compatibility with every device, browser, or network.
      </p>
      <h2>Future Features</h2>
      <p>
        Vexle currently does not require accounts, payments, or user-generated public profiles. If those
        features are introduced later, additional terms may apply and this page should be updated before launch.
      </p>
      <p>If you do not agree with these terms, please stop using the website.</p>
    </ContentPage>
  );
}
