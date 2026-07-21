"use client";

import { useEffect, useState } from "react";

import { PartyRecapShareActions, PartyRecapView } from "@/components/PartyRecapView";
import type { PartyPublicRecapResponse } from "@/types/api";

export function PartyRecapLanding({ token }: { token: string }) {
  const [recap, setRecap] = useState<PartyPublicRecapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(`/api/v1/party/recaps/${encodeURIComponent(token)}`, { cache: "no-store" });
        const body = await response.json() as PartyPublicRecapResponse | { error?: { message?: string } };
        if (!response.ok) throw new Error("This Party recap is unavailable.");
        if (active) setRecap(body as PartyPublicRecapResponse);
      } catch {
        if (active) setError("This Party recap is unavailable or has been revoked.");
      }
    })();
    return () => { active = false; };
  }, [token]);

  if (error) {
    return (
      <section className="party-invite-shell" aria-labelledby="party-public-recap-title">
        <div className="card card-border bg-base-100">
          <div className="card-body p-5 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Public Party recap</p>
            <h1 className="card-title text-3xl" id="party-public-recap-title">Recap unavailable</h1>
            <div className="alert alert-warning"><span>{error}</span></div>
            <div className="card-actions"><a className="btn min-h-11" href="/party/">Create or join a Party</a></div>
          </div>
        </div>
      </section>
    );
  }

  if (!recap) {
    return (
      <section className="party-invite-shell" aria-labelledby="party-public-recap-title" aria-busy="true">
        <div className="card card-border bg-base-100">
          <div className="card-body p-5 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-60">Public Party recap</p>
            <h1 className="card-title text-3xl" id="party-public-recap-title">Opening recap…</h1>
            <div className="skeleton h-48 w-full" aria-label="Loading Party recap" />
          </div>
        </div>
      </section>
    );
  }

  const url = typeof window === "undefined" ? `/party/recap/${token}` : window.location.href;
  return (
    <section className="grid gap-5 py-5 sm:py-8">
      <PartyRecapView recap={recap.recap} headingLevel="h1" />
      <PartyRecapShareActions recap={recap.recap} url={url} />
      <div className="alert alert-soft" role="note"><span>This unindexed recap was published with every participant's consent. Sharing it never changes rewards or access chances.</span></div>
      <div><a className="btn min-h-11" href="/party/">Create or join a Party</a></div>
    </section>
  );
}
