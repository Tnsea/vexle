import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";
import { SupportReference } from "@/components/SupportReference";
import { currentCommunityLinks, currentSupportEmail } from "@/lib/community";

export const metadata: Metadata = {
  title: "Contact Vexle - Support and Flag Corrections",
  description:
    "Find the official Vexle support path for account data, Growth corrections, bugs, flag corrections, and product feedback.",
  alternates: { canonical: "/contact/" },
};

const supportRoutes = [
  {
    title: "Account or data",
    detail: "Describe the action you were taking and whether you play as a guest or use a Vexle account. Never send your password.",
  },
  {
    title: "Growth or access correction",
    detail: "Include the UTC date, game mode, visible result, and the expected Growth, Pack, or Archive outcome. Do not attach private invite URLs.",
  },
  {
    title: "Bug report",
    detail: "Include the page name, browser and device, steps to reproduce, and the exact visible error. A cropped screenshot is optional.",
  },
  {
    title: "Flag correction",
    detail: "Name the country or entity, explain the geometry or color issue, and include a reliable government or vexillological source when possible.",
  },
  {
    title: "Feature feedback",
    detail: "Explain the player problem, the desired outcome, and which mode is affected. Please avoid sending personal or account information.",
  },
] as const;

export default function ContactPage() {
  const supportEmail = currentSupportEmail();
  const communityLinks = currentCommunityLinks();

  return (
    <ContentPage active="contact" title="Contact Vexle">
      <p>
        Choose the closest route below so a report can be checked against the correct game rule or content
        version. Vexle does not ask for passwords, private challenge links, or full account exports.
      </p>

      <section aria-labelledby="contact-routes-title">
        <h2 id="contact-routes-title">What to include</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {supportRoutes.map((route) => (
            <article className="card card-border bg-base-100 shadow-none" key={route.title}>
              <div className="card-body p-5">
                <h3 className="card-title text-lg">{route.title}</h3>
                <p className="text-sm text-base-content/70">{route.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <SupportReference />

      <section aria-labelledby="official-contact-title">
        <h2 id="official-contact-title">Official contact</h2>
        {supportEmail ? (
          <div className="alert alert-vertical border border-base-content/25 bg-base-100 shadow-none sm:alert-horizontal">
            <div className="min-w-0 flex-1">
              <strong>Support email</strong>
              <p className="mt-1 break-words text-sm text-base-content/70">Open your email app and include the relevant checklist above.</p>
            </div>
            <a className="btn min-h-11 w-full sm:w-auto" href={`mailto:${supportEmail}`}>Email {supportEmail}</a>
          </div>
        ) : (
          <div className="alert alert-soft" role="status">
            <span>
              The official support mailbox is being verified. Do not send private information to addresses or accounts that are not linked from this page.
            </span>
          </div>
        )}
      </section>

      <section aria-labelledby="community-title">
        <h2 id="community-title">Official community channels</h2>
        {communityLinks.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {communityLinks.map((link) => (
              <a
                className="btn btn-outline min-h-11"
                href={link.href}
                key={link.label}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : (
          <p>
            No community account has been published in the current configuration. Verified links will appear
            here; Vexle does not guess usernames or endorse unofficial accounts.
          </p>
        )}
      </section>
    </ContentPage>
  );
}
