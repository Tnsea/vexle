import Link from "next/link";
import type { ReactNode } from "react";

import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader, type SiteHeaderProps } from "@/components/SiteHeader";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";

export interface ContentPageProps {
  active: Extract<NonNullable<SiteHeaderProps["active"]>, "about" | "privacy" | "terms" | "changelog" | "contact">;
  title: string;
  children: ReactNode;
}

export function ContentPage({ active, title, children }: ContentPageProps) {
  const breadcrumbName = {
    about: "About Vexle",
    privacy: "Privacy Policy",
    terms: "Terms of Use",
    changelog: "Changelog",
    contact: "Contact",
  }[active];
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: breadcrumbName, path: `/${active}/` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active={active} />
      <main className="content-shell" id="main-content">
        <article className="content-card">
          <header className="content-header">
            <nav className="content-eyebrow" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">{breadcrumbName}</span>
            </nav>
            <h1>{title}</h1>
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
