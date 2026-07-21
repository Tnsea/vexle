import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  buildCurrentContentSnapshot,
  contentSnapshotDigest,
  summarizeContentSnapshot,
} from "@/lib/content-release";
import {
  currentContentRelease,
  validateContentReleaseLock,
  validateContentReleaseManifest,
  contentReleaseManifest,
} from "@/lib/content-release-lock";

export const metadata: Metadata = {
  title: "Content Release Review - Vexle Operations",
  description: "Read-only validation, source-license, and deployment provenance report for Vexle content.",
  alternates: { canonical: null },
  robots: { index: false, follow: false, nocache: true },
};

const timestampFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

const domainDescriptions = {
  daily: "Ordered UTC answer rotation and fixed epoch.",
  events: "Rules, Pack references, copy, and live windows.",
  packs: "Visible copy, access rules, content revisions, and flag order.",
  bounties: "Eligible pool, target count, threshold, and scoring versions.",
  flags: "Authorized catalog entries and immutable model provenance.",
  grades: "Registered score bands and current Grade table.",
} as const;

const auditLabels = {
  "draft-created": "Draft created",
  "rollback-draft-created": "Rollback Draft created",
  "submitted-for-review": "Submitted for Review",
  approved: "Approved",
  published: "Published",
  rejected: "Rejected",
} as const;

export default function ContentReleaseOperationsPage() {
  const snapshot = buildCurrentContentSnapshot();
  validateContentReleaseManifest(contentReleaseManifest);
  validateContentReleaseLock(currentContentRelease, snapshot);
  const digest = contentSnapshotDigest(snapshot);
  const summaries = summarizeContentSnapshot(snapshot);
  const reviewedAssets = snapshot.flags.reviewedAssets;

  return (
    <>
      <SiteHeader active="ops" />
      <main className="content-shell" id="main-content">
        <article className="content-card">
          <header className="content-header">
            <nav className="content-eyebrow" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">Content release</span>
            </nav>
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <h1 className="min-w-0 sm:flex-1">Content Release Review</h1>
              <span className="badge badge-success badge-lg capitalize">
                {currentContentRelease.state}
              </span>
            </div>
            <p className="content-meta">
              Read-only repository report. It cannot edit, approve, publish, or roll back content.
            </p>
          </header>

          <div className="alert alert-soft" role="status">
            <span>
              The six-domain snapshot, reviewed Flag asset sources, and release history match the current
              Published lock. The separate authenticated workbench can import and review Drafts; publishing
              and deployment remain unavailable.
            </span>
          </div>

          <div className="flex justify-end">
            <Link className="btn min-h-11" href="/ops/content/manage/">
              Open Draft workbench
            </Link>
          </div>

          <section aria-labelledby="release-lock-title">
            <h2 id="release-lock-title">Current release lock</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="card card-border bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <h3 className="card-title text-lg">Release identity</h3>
                  <dl className="grid gap-3 text-sm">
                    <div>
                      <dt className="text-base-content/60">Release ID</dt>
                      <dd className="mt-1 break-all font-mono">{currentContentRelease.id}</dd>
                    </div>
                    <div>
                      <dt className="text-base-content/60">Snapshot schema</dt>
                      <dd className="mt-1 font-mono">{currentContentRelease.snapshotSchemaVersion}</dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="card card-border bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <h3 className="card-title text-lg">Canonical digest</h3>
                  <p className="font-mono text-sm text-base-content/65">{digest.slice(0, 19)}…{digest.slice(-12)}</p>
                  <code className="block select-all break-all rounded-box bg-base-200 p-3 text-xs leading-relaxed">
                    {digest}
                  </code>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="release-workflow-title">
            <h2 id="release-workflow-title">Repository release workflow</h2>
            <div className="grid gap-3 lg:grid-cols-3">
              <article className="card card-border bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="card-title text-lg">Intentional Draft</h3>
                    <span className="badge badge-outline">Available</span>
                  </div>
                  <p className="text-sm text-base-content/75">
                    Emits reviewable JSON only after the authoritative content differs from this Published lock.
                    A clean snapshot fails closed.
                  </p>
                  <code className="mt-auto block select-all overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs leading-relaxed">
                    npm run content:draft -- --id &lt;release-id&gt; --actor &lt;actor&gt; --created-at &lt;UTC&gt;
                  </code>
                </div>
              </article>

              <article className="card card-border bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="card-title text-lg">Asset evidence</h3>
                    <span className="badge badge-success badge-soft">Locked</span>
                  </div>
                  <p className="text-sm text-base-content/75">
                    Every registered local Flag path asset must match its reviewed source, license, content digest,
                    and geometry manifest before it enters the release snapshot.
                  </p>
                  <p className="mt-auto text-sm">
                    <strong>{reviewedAssets.length}</strong> reviewed local asset{reviewedAssets.length === 1 ? "" : "s"}
                    <span className="text-base-content/55"> · {snapshot.flags.assetReferenceVersion}</span>
                  </p>
                </div>
              </article>

              <article className="card card-border bg-base-100 shadow-none">
                <div className="card-body p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="card-title text-lg">Signed deployment</h3>
                    <span className="badge badge-outline">Ed25519</span>
                  </div>
                  <p className="text-sm text-base-content/75">
                    The deploy gate binds this release to one source revision, build ID, signing key, and exact
                    Preview, Staging, or Production environment.
                  </p>
                  <code className="mt-auto block select-all overflow-x-auto rounded-box bg-base-200 p-3 font-mono text-xs leading-relaxed">
                    npm run content:deploy:verify -- --file &lt;provenance.json&gt; …
                  </code>
                </div>
              </article>
            </div>
          </section>

          <section aria-labelledby="asset-evidence-title">
            <h2 id="asset-evidence-title">Reviewed Flag asset evidence</h2>
            <div className="grid gap-3">
              {reviewedAssets.map((asset) => (
                <article className="card card-border bg-base-100 shadow-none" key={asset.assetId}>
                  <div className="card-body p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="card-title text-lg">{asset.assetId}</h3>
                        <p className="mt-1 font-mono text-xs text-base-content/60">
                          {asset.flagCode.toUpperCase()} · revision {asset.revision} · {asset.contentSha256.slice(0, 19)}…
                        </p>
                      </div>
                      <span className="badge badge-success badge-soft">Source + license reviewed</span>
                    </div>
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-base-content/60">Authoritative source</dt>
                        <dd className="mt-1 break-words">
                          <a className="link" href={asset.source.url} rel="noreferrer">
                            {asset.source.publisher}
                          </a>
                          <span className="block text-xs text-base-content/55">
                            Retrieved {asset.source.retrievedAt}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-base-content/60">License evidence</dt>
                        <dd className="mt-1 break-words">
                          {asset.license.url ? (
                            <a className="link" href={asset.license.url} rel="noreferrer">
                              {asset.license.name}
                            </a>
                          ) : asset.license.name}
                          <span className="block text-xs text-base-content/55">
                            Reviewed {asset.review.reviewedAt} by {asset.review.reviewer}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="content-domains-title">
            <h2 id="content-domains-title">Validated content domains</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {summaries.map((domain) => (
                <article className="card card-border bg-base-100 shadow-none" key={domain.key}>
                  <div className="card-body p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="card-title text-lg">{domain.label}</h3>
                      <span className="badge badge-outline shrink-0">{domain.itemCount}</span>
                    </div>
                    <p className="font-mono text-xs text-base-content/60">{domain.version}</p>
                    <p className="text-sm text-base-content/75">{domainDescriptions[domain.key]}</p>
                    <p className="mt-auto border-t border-base-content/15 pt-3 text-xs text-base-content/60">
                      {domain.detail}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="approval-trail-title">
            <h2 id="approval-trail-title">Immutable approval trail</h2>
            <ul className="timeline timeline-compact timeline-snap-icon timeline-vertical p-0">
              {currentContentRelease.audit.map((entry) => (
                <li className="pb-5" key={entry.sequence}>
                  <div className="timeline-middle self-start pt-4" aria-hidden="true">
                    <span className="status status-success status-md" />
                  </div>
                  <div className="timeline-end timeline-box w-[calc(100%-0.5rem)] min-w-0 bg-base-100 shadow-none sm:w-full">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{auditLabels[entry.action]}</strong>
                      <span className="badge badge-ghost">#{entry.sequence}</span>
                    </div>
                    <p className="mt-2 text-sm">
                      <span className="font-mono">{entry.actor}</span>
                      <span className="text-base-content/55"> · {timestampFormatter.format(new Date(entry.at))}</span>
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wide text-base-content/55">
                      {entry.fromState ?? "new"} → {entry.toState}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="local-gate-title">
            <h2 id="local-gate-title">Release gate</h2>
            <div className="card card-border bg-base-100 shadow-none">
              <div className="card-body p-5">
                <p>Run this deterministic gate before a content commit or deployment:</p>
                <code className="block select-all overflow-x-auto rounded-box bg-neutral p-4 font-mono text-sm text-neutral-content">
                  npm run content:validate
                </code>
                <p className="text-sm text-base-content/65">
                  A changed registry must be reviewed and appended as a new release. Build signing and
                  environment verification are separate required gates; Published history is never edited in place.
                </p>
              </div>
            </div>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
