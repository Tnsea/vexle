import Link from "next/link";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader, type SiteHeaderProps } from "@/components/SiteHeader";

export interface ContentPageProps {
  active: NonNullable<SiteHeaderProps["active"]>;
  title: string;
  children: ReactNode;
}

export function ContentPage({ active, title, children }: ContentPageProps) {
  return (
    <>
      <SiteHeader active={active} />
      <main className="content-shell" id="main-content">
        <article className="content-card">
          <header className="content-header">
            <p className="content-eyebrow">Vexle / {active}</p>
            <h1>{title}</h1>
            <p className="content-meta">Reviewed and updated by the Vexle Editorial Team. 2026-07-16.</p>
          </header>
          {children}
          <p className="content-cta">
            <Link href="/">Play Vexle</Link>
          </p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
