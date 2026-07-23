import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";
import { DeleteGameData } from "@/components/DeleteGameData";

export const metadata: Metadata = {
  title: "Vexle Privacy Policy - Game and Account Data",
  description:
    "Vexle privacy policy explains game data, optional account credentials, essential cookies, server storage, analytics, and deletion choices.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <ContentPage active="privacy" title="Vexle Privacy Policy - Game and Account Data">
      <h2>Privacy Policy</h2>
      <p><strong>Last updated:</strong> July 23, 2026.</p>
      <p>
        Vexle is designed to be playable without creating an account. You do not need to provide a username,
        email address, or password to play the daily flag drawing game.
      </p>
      <p>
        After completing a Daily, you may optionally choose a separate public display name and opt into the
        Daily ranking. The public board never shows the anonymous session identifier, account login identifier,
        drawing, or exact completion time. If you do not opt in, your result stays off the named board;
        only your private placement is returned to your browser.
      </p>
      <p>
        Daily Draw and Daily Recall use two independent public-ranking choices. They may share the same
        moderated public display name, but enabling Draw never enables Recall and enabling Recall never enables
        Draw. Before you complete today&apos;s relevant game, that board returns only a valid participant count;
        peer names, points, Rank, answers and your private placement remain hidden. You can leave either public
        board at any time, including before finishing the current day, without deleting private results or
        changing the other board.
      </p>
      <p>
        When you play, Vexle creates a random anonymous session identifier in a secure, HttpOnly cookie. The
        server stores your submitted drawing, versioned drawing-operation timeline, server-calculated score,
        puzzle identifier, play mode, and submission time so that your daily result, private Replay, and streak
        remain available on the same browser. The timeline contains tools, colours, sizes, relative timing, and
        normalized canvas coordinates; it is not included in public result links. The cookie does not contain
        your name, email address, score, or drawing.
      </p>
      <p>
        Recall runs are also connected to the random session. The server stores the Recall mode,
        rule version, three selected flags, flash start and end times, structure choices, submitted
        region colours, response times, server-calculated points, Recall Streak, and whether that
        completion qualified for growth progress. These records support fair timing, refresh
        recovery, duplicate protection, and valid-play-only access progress.
      </p>
      <p>
        Private Recall Stats aggregate completed current-rule runs on a separate 0–450 scale, with Daily,
        Practice and Pack filters, UTC periods, Daily Recall Streaks and personal Rank distribution. Recall
        totals are never mixed into 0–100 Draw averages, Grades or Sticker thresholds. Recall Stats sharing
        creates an aggregate PNG and text locally in your browser; it does not create a public Stats URL and
        excludes countries, flag codes, structures, colours, response times, run or session identifiers and
        reward state.
      </p>
      <p>
        The private Recall deep-analysis view derives round, flag, Pack, and run-history summaries from those
        existing Recall records. It may return the saved country, Accuracy, Memory, points, shape result, and
        exact response time to the current canonical browser or linked recovery profile. It does not return
        submitted region colours, template choices, model hashes, internal run or session identifiers, or
        recovery secrets, and it does not create a public link. The API is not cached, the Stats page is not
        indexed, and these private details are not sent to analytics or copied into Recall Stats shares.
        Unverifiable or incomplete records are excluded rather than silently recalculated against a current
        flag model; an internally consistent fast or slow result can remain in private history even when it was
        not eligible for public ranking or play rewards.
      </p>
      <p>
        Classic Build stores its server run, country code, up to six submitted structures and region
        colours, per-region feedback, completion state, and valid-play decision. Before a Build run
        is complete, its API responses do not include the correct structure or colour placement.
      </p>
      <p>
        Private Build Stats revalidate completed Classic Build runs and attempts against the exact saved
        flag revision before deriving solve rate, attempts, best score, UTC periods, and history. Damaged or
        unverifiable records stay outside the aggregate. The private history can show the country, saved Pack
        title and version, outcome, per-attempt score, shape result, and feedback counts to the current canonical
        browser or linked recovery profile, but it does not return raw region colours, templates, model hashes,
        or internal identifiers. Build Stats text and 1080 × 1350 PNG cards are generated locally from aggregate
        values only; they create no public Stats URL and contain no country or attempt detail. Viewing, filtering,
        expanding, copying, downloading, or sharing Build Stats never changes Growth, probability, guarantees,
        Archive Keys, Pack access, Stickers, or Trophies.
      </p>
      <p>
        The private Archive can list historical UTC dates, filter them by month or completion state, and search
        dates or country names already revealed by this browser. Locked country names are never included in the
        search source or response. Archive filters remain in page memory rather than the URL or browser storage,
        and pagination cursors are short-lived, signed, bound to the current session and query, and invalidated
        when its Archive facts change. Archive responses are not cached, the page is not indexed, and browsing,
        searching, filtering, loading older dates, or opening a featured date does not change Growth, probability,
        guarantees, Archive Keys, Pack access, Stickers, Trophies, or sharing state.
      </p>
      <p>
        Draw, Recall, and Build Stats can each store an optional weekly active-day goal for the selected
        family and mode. A goal is a private preference of one to seven UTC days in the current Monday-to-Sunday
        week. Progress is derived from the same completed play records already used by Stats, so playing several
        times on one UTC day still counts as one active day. Goals are never public, never added to Stats share
        text or images, and never change Growth, probability, guarantees, Archive Keys, Pack access, Stickers,
        Trophies, or any other access right.
      </p>
      <p>
        The same private Stats page derives a read-only twelve-month view for Draw, Recall, and Build from
        verified records already available to the selected family and mode. It uses UTC calendar months,
        equal rolling 90-day windows, and matching month-to-date UTC dates for year-over-year comparisons;
        missing history remains visibly empty. These aggregates are not a public profile, are not included in
        share text or images, and do not change goals, Growth, probability, guarantees, Archive Keys, Packs,
        Stickers, Trophies, rankings, or access rights.
      </p>
      <p>
        Valid play can add free-access progress. Vexle stores the source result, awarded steps,
        versioned probability, a server-generated random outcome, guarantee state, Archive Key
        balance, saved Growth Pack candidates, your selected Pack, and the resulting access grant.
        We do not store a client-predictable random seed. Sharing, invitations, and external
        activity do not change the probability or guarantee.
      </p>
      <p>
        Pack play stores the Pack and flag identifiers, activity type (Draw, Recall, or Build),
        best server score, latest valid source, Sticker award time, and Pack Trophy completion.
        Pack access is resolved again by the server whenever play starts; a browser button alone
        cannot grant access.
      </p>
      <p>
        Archive unlocks store the historical UTC date, server-derived flag code, a duplicate-protection
        request identifier, Key consumption time, and any completed Archive result. Archive results are
        labelled separately and do not enter the original Daily ranking, percentile, Streak, or reward progress.
      </p>
      <p>
        Your private Gallery is derived from those saved Draw results and does not create a public profile.
        Drawing images are returned only after the server verifies that the result belongs to the current
        canonical session. You can hide or restore an item inside the Gallery; this stores a reversible private
        presentation timestamp and does not delete the result or change Stats, World Map progress, ranking,
        Growth, Archive Keys, Pack access, Stickers, Trophies, or existing shares. You can also select up to 24
        owned items and download their original PNG files with a limited manifest in one ZIP. The server validates
        the whole selection before returning it, does not include session or account identifiers in the manifest,
        and does not retain the generated ZIP. Sharing one Gallery item creates the same expiring signed result
        link used elsewhere; it does not publish the Gallery. World Map progress is also derived from saved Draw
        scores: a best score of 85% or higher lights the matching configured place. Aggregate map images are
        generated locally and do not contain your drawings or internal session identifier.
      </p>
      <p>
        A completed Recall run can create an optional signed link that expires after 30 days. Before the
        UTC Daily reset, the shared response contains only the three round points and multipliers, total
        score, Recall Rank, and Streak; countries, flag codes, structures, colours, model references, response
        times, and named session or run fields are not returned in the public JSON, page, or card. The signed
        bearer token itself encodes a run UUID and expiry in authenticated base64url form, so anyone who has
        the link can open it until it expires or the source run is deleted. Recall share images are rendered
        locally in your browser and are not uploaded by the Share Center. Creating or opening a link does not
        change reward progress, probability, guarantees, Archive Keys, Pack access, Stickers, or Trophies.
      </p>
      <p>
        If you equip an earned Pack Sticker, Vexle stores that Sticker&apos;s Pack and flag identifiers on your
        canonical profile. The equipped Sticker can appear on your World Map, an opted-in public Daily ranking,
        and result links you intentionally share. You can remove or replace it from the Gallery collection shelf.
        You may also create an independent Sticker or current-version Trophy summary and 1080 × 1350 image from
        that shelf. Those assets are rendered locally from the server-verified collectible plus public Pack catalog
        facts; they do not create a public profile or link, are not uploaded by Vexle, and exclude drawings, scores,
        award times, account details, internal identifiers, and reward state.
      </p>
      <h2>Optional Vexle Account</h2>
      <p>
        You can keep playing without an account. If you register, Vexle stores the username or email login
        identifier you submit, plus a salted one-way password hash. Vexle does not store the password you typed and
        does not publish the login identifier. A returning sign-in combines eligible local browser data
        with the saved account under the fixed account-merge rules. Your optional public Ranking name remains a
        separate field and is never inferred from the login identifier.
      </p>
      <p>
        A connected account with a valid shared display name may separately publish an explicit Public
        Profile. This consent is independent from both rankings, Friends, Leagues, Party, Gallery, and result
        sharing. The public page contains only the display name, a currently earned equipped Sticker, verified
        aggregate Draw and Recall progress, aggregate World Map and collection counts, and current-version Pack
        Trophy summaries. It does not contain drawings, exact play dates, per-flag scores, Gallery items,
        relationships, account or recovery data, internal identifiers, reward probability, guarantees, or access
        rights. Anyone with the random link may view and reshare it until the owner unpublishes it or rotates the
        link. Unpublishing closes the current page; rotation closes the previous URL immediately. Public Profile
        pages are excluded from search indexing, canonical links, the sitemap, and analytics. Account export
        includes the owner&apos;s publication state, public URL, revision, and public timestamps; account deletion
        removes the publication and closes its URL.
      </p>
      <p>
        The Account page lists linked browsers using a separate random revocation identifier, linked time,
        last-active time, and current/primary state. Vexle does not use this list to store a device name,
        fingerprint, precise location, or raw session identifier in the page response.
      </p>
      <p>
        A connected account can also create one personal Friend Invite that expires after 30 days.
        The link contains a high-entropy capability; the database stores only its cryptographic digest. Replacing
        the link immediately revokes the old one. Opening or previewing an invite does not create a browser
        session or relationship. Only an explicit acceptance can create an anonymous session and store the
        inviter, invitee, acceptance time, and originating invite. Account shows only the relationship role,
        acceptance date, an optional name the other player already made public through Ranking, and aggregate
        completed Challenge counts and UTC days. It does not show the other player&apos;s email, OAuth identity,
        internal identifiers, drawings, scores, recovery information, or invite token. Account merging removes
        duplicate or self relationships; account deletion removes relationships involving that profile without
        deleting the other player&apos;s unrelated data. Friend Invites never change rewards, access, or probability.
      </p>
      <p>
        Connected profiles with a moderated public Ranking name can create or join a Private League of up to
        25 active members. The League stores its private name, join policy, Owner, member state, saved public-name
        snapshots, management audit events, and a cryptographic digest of the current invite capability. It does
        not store the raw invite code. Active members can compare valid Daily Draw aggregates for today and the
        current seven-day UTC window. A member&apos;s League profile exposes only an aggregate World Map count,
        earned Stickers, Pack Trophies, equipped Sticker, and public Draw statistics; it excludes drawings,
        per-country scores, Gallery data, email, OAuth identity, recovery material, and internal session IDs.
        Leaving, removal, closing, or account deletion freezes at most seven days of valid Daily ranking rows
        before profile access ends. Account export includes only the user&apos;s League name, policy, role and state,
        never another member&apos;s identity or an invite capability. League actions never change Growth, rewards,
        access, probability, guarantees, Archive Keys, Stickers, or Trophies.
      </p>
      <p>
        A connected recovery profile also has a private Activity inbox for recent Friend acceptance, private
        Challenge or Rematch state, and Private League membership changes. The inbox projects those existing
        server records for at most 30 days and returns no more than 100 items; it does not copy drawings, scores,
        invite codes, token hashes, account identifiers, or recovery data into a second activity ledger. Vexle
        stores only an owner-scoped event fingerprint and read time when you mark an item read. Read receipts
        follow account merge and deletion. Account export contains the current bounded event category, kind,
        title, occurrence time, and read time, but excludes event keys and action links. The current build sends
        no email, SMS, operating-system push, browser notification, realtime message, or marketing reminder.
        Listing, reading, refreshing, or opening activity never changes rewards, access, probability, guarantees,
        Rankings, Friends, Leagues, or public visibility.
      </p>
      <p>
        A connected recovery profile can privately report or block a player it has encountered through an
        accepted Friend connection or a shared Private League. A connected non-owner viewer may also report a
        currently published Public Profile, but the public page offers no block action because anonymous public
        access cannot be tailored to a viewer-specific block. A block stores the two canonical profile
        references, the blocked player&apos;s public-name snapshot, status, and server times. It hides the Friend
        relationship from both Account projections and replaces identity with “Blocked member” in shared League
        rankings without deleting the ranking facts. A report stores the reporter and subject references, Friend
        League, or Public Profile source, public-name snapshot, selected reason, optional plain-text note, received status, and
        server time. Reports are not shown to the subject and do not automatically suspend, notify, or publicly
        mark anyone. Account export includes only the current user&apos;s block name/time and report
        source/name/reason/status/time; it excludes notes, identifiers, request receipts, and reports made by
        other people. Account deletion removes blocks and reports involving that profile. Reporting, blocking,
        unblocking, or viewing Safety settings never changes Growth, access probability, guarantees, Archive
        Keys, Packs, Stickers, Trophies, Rankings, or any other reward.
      </p>
      <p>
        Party Draw, Recall, and Spy rooms use a private invite capability and an eight-character room code. The database
        stores separate cryptographic digests rather than either raw capability. A joined player can see room
        display names, readiness, connection state, and the public state allowed by the selected mode. Before a
        Draw or Recall round locks, each drawing and replaceable draft is visible only to its owner. In Spy, each
        player receives only their own role and time-limited briefing; current drafts, other ballots, the Spy
        identity, and the selected flag remain private until the round result. Submitted region drawings then
        become visible only to joined participants. Party drawings
        do not enter Gallery, Ranking, Stats, Streaks, World Map, public sharing, or Replay automatically. A
        completed match can count once as valid play toward the existing Growth access system, but inviting,
        sharing, winning, waiting, or viewing a result does not change access probability or grant a bonus.
        Private drawings and completed-room review data have a 30-day maximum retention window; deletion removes
        that player&apos;s private drafts, unrevealed ballot, and drawing payloads without deleting another
        player&apos;s unrelated data.
      </p>
      <p>
        A completed Party Recap remains private to match participants unless every participant explicitly consents
        to showing their Party display name and submitted artwork. The Host may then create a separate unindexed
        public capability link; the database stores its cryptographic digest, not the raw link token. The link
        expires no later than the underlying 30-day Party retention deadline. A participant may withdraw consent
        at any time, which closes the public recap immediately, and the Host may replace or revoke the public link.
        Public Recap responses show final standings, sanitized round artwork, and aggregate Spy outcomes, but never
        individual Spy ballots, drawing timelines, session identifiers, access entitlements, or another player&apos;s
        consent choice. Opening, copying, sharing, or downloading a Recap does not create Growth progress or access.
      </p>
      <p>
        When password sign-in connects a browser that already has local Vexle data, the server uses a hashed,
        one-time internal merge token that expires after ten minutes.
        Daily and Archive conflicts keep the destination copy; Pack progress, Stickers, Trophies, Archive days,
        pending rewards, and play-earned access are combined. Duplicate Daily growth events are removed and
        saved random outcomes are never drawn again. The server retains a minimal merge audit containing
        internal session references, the rules version, aggregate preview/result data, and merge time.
        The destination&apos;s equipped Sticker is kept; a source Sticker is inherited only when the destination
        has no equipped choice. The destination&apos;s Draw and Recall ranking choices remain authoritative. A
        source Recall public choice is reset during merge rather than broadened or inferred from Draw; you can
        explicitly enable it again from the Recall Ranking page after completing the current Daily Recall.
        Weekly goals use the same destination-first rule: a destination goal is kept when both sides configured
        the same family and mode, while non-conflicting source goals are inherited.
      </p>
      <p>
        Connected browsers resolve gameplay to one canonical copy. The Account page can export that copy as
        JSON, including saved drawings and gameplay records but excluding session identifiers, recovery hashes,
        and merge secrets. The export includes each drawing&apos;s private Gallery visibility timestamp and private
        weekly goal settings, while goal progress remains derived from the exported play history. Private Recall
        analysis is derived rather than stored separately: a confirmed merge
        recomputes it from the combined canonical history, export already includes the underlying Recall run and
        round records, and deletion removes the source records and therefore the analysis. Deleting the recovery
        profile removes the canonical game data, weekly goals, internal links, and all linked browser sessions.
        Share links
        are still optional and do not increase progress, probability, guarantees, Archive Keys, or access rights.
      </p>
      <h2>Analytics and Cookies</h2>
      <p>
        Vexle uses an optional analytics choice to understand general site usage, such as page views, device
        type, browser type, and approximate region. Google Analytics remains off until you choose
        <em> Allow analytics</em>. Your choice is stored in this browser and can be changed with the
        <em> Privacy choices</em> control in the footer.
      </p>
      <p>
        The Google Analytics tag is only included when the operator configures a valid <code>VEXLE_GA_ID</code>
        environment variable and the browser has granted analytics consent. Signed <code>/share/**</code>,
        private <code>/challenge/**</code>, personal
        <code>/invite/**</code>, Private League <code>/league/**</code>, Public Profile <code>/profile/**</code>, and nested private or public-capability Party
        <code>/party/**</code> pages, together with private Archive, Gallery, Growth, Map, and Stats routes, do
        not load the analytics tag or send their paths; navigation into any of those pages disables a tag already
        loaded in the current tab. If analytics is enabled elsewhere, Google may place or read analytics cookies
        and process limited usage data, including IP address, device and browser information, approximate
        location, page URL, and interaction events, according to its own privacy policies. Vexle does not use
        analytics to collect account credentials.
        Submitted gameplay drawings are used to calculate and restore results, and private drawing timelines
        are used to rebuild Replay previews; neither is sent to analytics providers. When your browser supports
        Replay video export, the portrait frames, MediaRecorder encoding, Blob, and file download are created
        locally in that browser. Vexle does not upload or retain the generated video.
      </p>
      <h2>Advertising and Google AdSense</h2>
      <p>
        Vexle does not currently display advertising. If Google AdSense is enabled in the future, third-party
        vendors, including Google, may place or read cookies or use web beacons, IP addresses, and other
        identifiers to serve, limit, personalize, and measure ads. Google and its partners may use advertising
        cookies to select ads based on visits to Vexle and other websites.
      </p>
      <p>
        You can manage personalized advertising in{" "}
        <a className="link" href="https://adssettings.google.com/" rel="noopener noreferrer" target="_blank">
          Google Ads Settings
        </a>
        . You can also review industry opt-out choices at{" "}
        <a className="link" href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">
          aboutads.info
        </a>
        . Available controls and legal rights can vary by location.
      </p>
      <p>
        Advertising will remain disabled until Vexle has a valid publisher identity and completes the applicable
        consent setup. For users in the EEA, the United Kingdom, or Switzerland, any future AdSense serving must
        use a Google-certified consent management platform where required. Vexle will not intentionally include
        account login identifiers, public display names, drawings, private tokens, or precise location in ad
        requests, and private, capability, account, game-workspace, and low-value routes are excluded from the
        advertising plan.
      </p>
      <h2>Third-Party Services</h2>
      <p>
        Vexle may rely on hosting, analytics, security, or performance services to keep the website available.
        These providers may process technical information such as IP address, user agent, request time, and page
        URL as part of normal web delivery.
      </p>
      <p>
        We do not sell personal information or process payments. Advertising is not currently enabled, and a
        future advertising choice would not create marketing consent or affect Growth or play-earned access.
        Account registration is optional and does not create marketing or advertising consent. If Vexle adds
        comments, profile discovery, or other public social features, this policy will be updated before those
        features are used.
      </p>
      <h2>Precise Location and Children&apos;s Privacy</h2>
      <p>
        Vexle does not request or store precise device location. Hosting, security, analytics, or future
        advertising providers may infer an approximate region from an IP address as described above.
      </p>
      <p>
        Vexle is a general-audience geography game and is not designed as a child-directed service. We do not
        knowingly request a child&apos;s real name, school, precise location, or contact details for basic play.
        If a parent or guardian believes a child has submitted personal information through an account or public
        feature, use the Contact page to request review or deletion.
      </p>
      <h2>Your Choices</h2>
      <p>
        You can delete the results, drawings, private Replay timelines, Recall runs, submitted Recall
        regions, Recall timing, Streak, Classic Build runs and attempts, growth events, pending Pack
        choices, Archive Keys, Archive unlocks and results, access grants, Pack best scores, Stickers, Trophies,
        Gallery drawings, World Map progress, private weekly goals, Private League memberships, and the equipped Sticker preference associated
        with this browser at any time using the control below. This also deletes an optional ranking display name,
        removes any Public Profile publication, closes its URL, and clears the anonymous
        session cookie.
        You can leave either Draw or Recall public ranking without deleting scores from its Ranking page; this
        opt-out remains available even when today&apos;s board is locked. You can additionally clear site data in your
        browser settings or use browser controls to limit cookies and analytics.
      </p>
      <p>
        If this browser is connected to an account, use the Account page instead of the browser-only
        control below. Account deletion covers every linked browser; exporting first is optional. Deleting an
        anonymous browser that has never been connected affects only that browser session.
      </p>
      <DeleteGameData />
      <h2>Retention and Security</h2>
      <p>
        Game data remains associated only with the random browser session until it is deleted or removed under
        an operational retention policy. Scores are calculated by the Vexle server rather than trusted from
        browser input. Recall points, Build feedback, response time, Streak, and growth eligibility are
        calculated from server timestamps and saved run state rather than trusted from browser input.
        Lucky Pack outcomes use the server cryptographic random source and are stored for idempotent
        recovery. Hosting and security systems may temporarily process IP addresses and request metadata
        to deliver the site, prevent abuse, and diagnose faults.
      </p>
    </ContentPage>
  );
}
