import Link from "next/link";

const progressLinks = [
  {
    href: "/growth/",
    title: "Growth",
    detail: "See how valid play improves your chance of earning new access.",
  },
  {
    href: "/map/",
    title: "World Map",
    detail: "Watch countries light up when your Draw score reaches 85%.",
  },
  {
    href: "/gallery/",
    title: "Gallery",
    detail: "Revisit saved drawings, Stickers, Trophies, and private exports.",
  },
  {
    href: "/stats/",
    title: "Stats",
    detail: "Review Draw, Recall, and Build trends after you have results.",
  },
  {
    href: "/#daily-ranking",
    title: "Daily Ranking",
    detail: "Compare today only when you choose to publish a display name.",
  },
] as const;

export function MyVexleOverview() {
  return (
    <section className="my-vexle-overview" aria-labelledby="my-vexle-title">
      <header className="my-vexle-hero">
        <div>
          <p>Everything your play unlocks</p>
          <h2 id="my-vexle-title">My Vexle</h2>
          <p>
            Play stays simple. Your progress, collection, history, social activity, and recovery
            controls meet here when you want them.
          </p>
        </div>
        <Link className="btn" href="/">
          Play today&apos;s flag
        </Link>
      </header>

      <div className="my-vexle-sections">
        <section aria-labelledby="keep-playing-title">
          <div className="my-vexle-section-heading">
            <h2 id="keep-playing-title">Keep playing</h2>
            <p>Choose a route only when today&apos;s result leaves you wanting another round.</p>
          </div>
          <ul className="list my-vexle-list">
            <li className="list-row">
              <div className="list-col-grow">
                <strong>Packs</strong>
                <span>Practise a themed collection across Draw, Recall, and Build.</span>
              </div>
              <Link className="btn btn-ghost" href="/packs/">Open</Link>
            </li>
            <li className="list-row">
              <div className="list-col-grow">
                <strong>Archive</strong>
                <span>Use play-earned Keys to return to a past Daily.</span>
              </div>
              <Link className="btn btn-ghost" href="/archive/">Open</Link>
            </li>
            <li className="list-row">
              <div className="list-col-grow">
                <strong>Party</strong>
                <span>Start a private Draw, Recall, or Spy room with people you know.</span>
              </div>
              <Link className="btn btn-ghost" href="/party/">Open</Link>
            </li>
          </ul>
        </section>

        <section aria-labelledby="progress-title">
          <div className="my-vexle-section-heading">
            <h2 id="progress-title">See what your play became</h2>
            <p>These views are outcomes of playing, not decisions you need to make before it.</p>
          </div>
          <ul className="list my-vexle-list">
            {progressLinks.map((item) => (
              <li className="list-row" key={item.href}>
                <div className="list-col-grow">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </div>
                <Link className="btn btn-ghost" href={item.href}>View</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="my-vexle-social-note">
        Challenge links begin on a result. Friend invitations, private Leagues, Activity, profile
        publishing, safety, and recovery controls continue below only when your account state makes
        them relevant.
      </p>
    </section>
  );
}
