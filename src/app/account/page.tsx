import type { Metadata } from "next";

import { AccountCenter } from "@/components/AccountCenter";

export const metadata: Metadata = {
  title: "Account - Save Your Vexle Progress",
  description:
    "Create a Vexle account with a username or email and password to keep play history across browsers and manage private progress.",
  alternates: { canonical: null },
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <main className="account-shell" id="main-content">
      <AccountCenter />
    </main>
  );
}
