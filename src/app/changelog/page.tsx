import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";
import {
  CHANGELOG_CATEGORY_LABELS,
  changelogEntries,
} from "@/lib/community";

export const metadata: Metadata = {
  title: "Vexle Changelog - Features, Rules, and Fixes",
  description:
    "Read dated Vexle updates covering new game features, scoring and Growth rule changes, privacy boundaries, and product fixes.",
  alternates: { canonical: "/changelog/" },
};

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

export default function ChangelogPage() {
  return (
    <ContentPage
      active="changelog"
      title="Vexle Changelog"
    >
      <p>
        Every public release records meaningful features, rule changes, and fixes. Saved results keep the
        versions that produced them, so a new rule never silently rewrites an old game.
      </p>
      <ul className="timeline timeline-compact timeline-snap-icon timeline-vertical mt-10 p-0">
        {changelogEntries.map((entry) => (
          <li className="pb-8" id={entry.version} key={entry.version}>
            <div className="timeline-middle self-start pt-7" aria-hidden="true">
              <span className="status status-neutral status-md" />
            </div>
            <article className="timeline-end card card-border ml-3 w-full min-w-0 bg-base-100 shadow-none">
              <div className="card-body p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-2 text-sm text-base-content/65">
                  <span className="badge badge-neutral">{entry.version}</span>
                  <time dateTime={entry.date}>{dateFormatter.format(new Date(`${entry.date}T00:00:00.000Z`))}</time>
                </div>
                <h2 className="card-title font-serif text-2xl sm:text-3xl">{entry.title}</h2>
                <p>{entry.summary}</p>
                <ul className="mt-2 grid list-none gap-4 p-0">
                  {entry.changes.map((change) => (
                    <li className="border-t border-base-content/15 pt-4" key={`${entry.version}-${change.title}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge badge-outline badge-sm">
                          {CHANGELOG_CATEGORY_LABELS[change.category]}
                        </span>
                        <h3 className="m-0 text-base font-bold">{change.title}</h3>
                      </div>
                      <p className="mt-2 text-sm text-base-content/75">{change.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </ContentPage>
  );
}
