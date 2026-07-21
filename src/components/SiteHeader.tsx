"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { AccountSessionResponse } from "@/types/api";

export interface SiteHeaderProps {
  active?: "play" | "party" | "flags" | "website" | "packs" | "growth" | "archive" | "map" | "gallery" | "stats" | "ranking" | "account" | "about" | "privacy" | "terms" | "changelog" | "contact" | "ops";
}

export type HeaderAccountStatus = "loading" | "signed-in" | "signed-out" | "unavailable";

interface HeaderAccountLinksProps {
  accountActive: boolean;
  status: HeaderAccountStatus;
  signingOut?: boolean;
  signOutFailed?: boolean;
  onSignOut?: () => void;
}

export function HeaderAccountLinks({
  accountActive,
  status,
  signingOut = false,
  signOutFailed = false,
  onSignOut,
}: HeaderAccountLinksProps) {
  if (status === "loading" || status === "signed-out" || status === "unavailable") {
    return <Link href="/account/">Log in</Link>;
  }

  return (
    <span className="nav-account-actions">
      <Link
        className={accountActive ? "nav-active" : undefined}
        href="/account/"
        aria-current={accountActive ? "page" : undefined}
      >
        Account
      </Link>
      {status === "signed-in" && (
        <button
          className="btn btn-ghost btn-sm nav-logout"
          type="button"
          disabled={signingOut}
          onClick={onSignOut}
        >
          {signingOut ? "Logging out…" : signOutFailed ? "Retry log out" : "Log out"}
        </button>
      )}
      {signOutFailed && (
        <span className="sr-only" role="alert">Unable to log out. Try again.</span>
      )}
    </span>
  );
}

export function SiteHeader({ active = "play" }: SiteHeaderProps) {
  const [accountStatus, setAccountStatus] = useState<HeaderAccountStatus>("loading");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const accountActive = [
    "growth",
    "archive",
    "map",
    "gallery",
    "stats",
    "ranking",
    "account",
  ].includes(active);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAccountStatus() {
      try {
        const response = await fetch("/api/v1/account/session", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Account status request failed.");
        const body = await response.json() as AccountSessionResponse;
        if (typeof body.signedIn !== "boolean") throw new Error("Account status was invalid.");
        setAccountStatus(body.signedIn ? "signed-in" : "signed-out");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setAccountStatus("unavailable");
      }
    }

    void loadAccountStatus();
    return () => controller.abort();
  }, []);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      const response = await fetch("/api/v1/account/password/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Sign-out request failed.");
      window.location.reload();
    } catch {
      setSigningOut(false);
      setSignOutFailed(true);
    }
  }

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <nav className="navbar primary-nav" aria-label="primary">
        <div className="navbar-start">
          <Link className="brand-link" href="/">
            <Image
              className="brand-mark"
              src="/seo/favicon.svg"
              alt=""
              width={20}
              height={20}
              aria-hidden="true"
            />
            <span>Vexle</span>
          </Link>
        </div>

        <div className="navbar-end nav-links">
          <Link
            className={`nav-play${active === "play" ? " nav-active" : ""}`}
            href="/"
            aria-current={active === "play" ? "page" : undefined}
          >
            Play
          </Link>
          <Link
            className={active === "flags" ? "nav-active" : undefined}
            href="/flags"
            aria-current={active === "flags" ? "page" : undefined}
          >
            Flags
          </Link>
          <HeaderAccountLinks
            accountActive={accountActive}
            status={accountStatus}
            signingOut={signingOut}
            signOutFailed={signOutFailed}
            onSignOut={() => void signOut()}
          />
        </div>
      </nav>
    </header>
  );
}
