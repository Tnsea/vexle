import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function RecallShareNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="share-public-page" id="main-content">
        <section className="card card-border share-public-card" aria-labelledby="recall-share-error-title">
          <div className="card-body">
            <p className="share-public-kicker">Shared Recall result</p>
            <h1 className="card-title" id="recall-share-error-title">This link is no longer available.</h1>
            <div className="alert alert-warning" role="alert">
              <span>The link may be invalid, expired, deleted, or no longer safe to publish.</span>
            </div>
            <div className="card-actions"><Link className="btn" href="/">Play Vexle Recall</Link></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
