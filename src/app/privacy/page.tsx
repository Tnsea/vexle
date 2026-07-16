import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";
import { DeleteGameData } from "@/components/DeleteGameData";

export const metadata: Metadata = {
  title: "Vexle Privacy Policy - Anonymous Game Data",
  description:
    "Vexle privacy policy explains anonymous game data, essential cookies, server storage, analytics, and deletion choices.",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
  return (
    <ContentPage active="privacy" title="Vexle Privacy Policy - Anonymous Game Data">
      <h2>Privacy Policy</h2>
      <p>
        Vexle is designed to be playable without creating an account. We do not ask you to provide a name,
        email address, password, or payment information to play the daily flag drawing game.
      </p>
      <p>
        When you play, Vexle creates a random anonymous session identifier in a secure, HttpOnly cookie. The
        server stores your submitted drawing, server-calculated score, puzzle identifier, play mode, and
        submission time so that your daily result and streak remain available on the same browser. The cookie
        does not contain your name, email address, or score.
      </p>
      <h2>Analytics and Cookies</h2>
      <p>
        Vexle may use privacy-conscious analytics to understand general site usage, such as page views, device
        type, browser type, and approximate region. Analytics helps us improve performance, fix issues, and
        understand which pages are useful.
      </p>
      <p>
        The Google Analytics tag is only included when a gaId is configured in site.config.json. If analytics
        is enabled, Google may process limited usage data according to its own privacy policies. Vexle does not
        use analytics to collect account credentials or payment details. Submitted gameplay drawings are used
        to calculate and restore results; they are not sent to analytics providers.
      </p>
      <h2>Third-Party Services</h2>
      <p>
        Vexle may rely on hosting, analytics, security, or performance services to keep the website available.
        These providers may process technical information such as IP address, user agent, request time, and page
        URL as part of normal web delivery.
      </p>
      <p>
        We do not sell personal information. If Vexle adds accounts, ads, payments, comments, social features,
        or other services in the future, this policy will be updated before those features are used.
      </p>
      <h2>Your Choices</h2>
      <p>
        You can delete the results and drawings associated with this browser at any time using the control
        below. This also clears the anonymous session cookie. You can additionally clear site data in your
        browser settings or use browser controls to limit cookies and analytics.
      </p>
      <DeleteGameData />
      <h2>Retention and Security</h2>
      <p>
        Game data remains associated only with the random browser session until it is deleted or removed under
        an operational retention policy. Scores are calculated by the Vexle server rather than trusted from
        browser input. Hosting and security systems may temporarily process IP addresses and request metadata
        to deliver the site, prevent abuse, and diagnose faults.
      </p>
    </ContentPage>
  );
}
