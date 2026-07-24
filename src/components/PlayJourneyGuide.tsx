import Link from "next/link";

export function PlayJourneyGuide() {
  return (
    <section className="play-journey" aria-labelledby="play-journey-title">
      <header>
        <div>
          <p>Your Vexle loop</p>
          <h2 id="play-journey-title">Play Vexle first. The rest follows.</h2>
        </div>
        <p>
          Draw today&apos;s flag, compare the Vexle result, then choose practice or the Daily Top 100.
        </p>
      </header>

      <ol className="play-journey-steps">
        <li>
          <span aria-hidden="true">1</span>
          <div>
            <strong>Draw today&apos;s Vexle flag</strong>
            <p>Start with the country name and rebuild its flag from memory on the blank canvas.</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">2</span>
          <div>
            <strong>Reveal and compare in Vexle</strong>
            <p>See the reviewed reference, your server score, and the largest differences.</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">3</span>
          <div>
            <strong>Practice Vexle or check the Top 100</strong>
            <p>Choose one of 120 published Vexle country guides, or compare today&apos;s eligible Daily score.</p>
          </div>
        </li>
      </ol>

      <details className="collapse collapse-arrow play-journey-more">
        <summary className="collapse-title">Where do I manage my ranking choice?</summary>
        <div className="collapse-content">
          <p>
            <Link href="/account/">Account</Link> keeps your sign-in, public Draw ranking choice,
            connected browsers, and data controls together without adding settings to the ranking sidebar.
          </p>
        </div>
      </details>
    </section>
  );
}
