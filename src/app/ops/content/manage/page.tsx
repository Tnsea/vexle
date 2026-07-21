import type { Metadata } from "next";
import Link from "next/link";

import { ContentOperatorWorkbench } from "@/components/ContentOperatorWorkbench";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Content Draft Workbench - Vexle Operations",
  description: "Authenticated Vexle content Draft review workbench.",
  alternates: { canonical: null },
  robots: { index: false, follow: false, nocache: true },
};

export default function ContentOperatorWorkbenchPage() {
  return (
    <>
      <SiteHeader active="ops" />
      <main className="content-shell" id="main-content">
        <article className="content-card">
          <header className="content-header">
            <nav className="content-eyebrow" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true"> / </span>
              <Link href="/ops/content/">Content release</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">Draft workbench</span>
            </nav>
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <h1>Content Draft Workbench</h1>
              <span className="badge badge-outline badge-lg">No publish control</span>
            </div>
            <p className="content-meta">
              Import intentional release artifacts, request independent review, and record an append-only decision trail.
            </p>
          </header>

          <div className="alert alert-soft" role="note">
            <span>The HTML shell contains no operator identity. Private state is loaded only after the client requests the authenticated API.</span>
          </div>

          <ContentOperatorWorkbench />
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
