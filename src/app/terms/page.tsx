import type { Metadata } from "next";

import { ContentPage } from "@/components/ContentPage";

export const metadata: Metadata = {
  title: "Vexle Terms of Use - Daily Flag Drawing Game",
  description:
    "Vexle terms of use cover personal gameplay, flag content, service availability, and future online game features.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <ContentPage active="terms" title="Vexle Terms of Use - Daily Flag Drawing Game">
      <h2>Terms of Use</h2>
      <p><strong>Last updated:</strong> July 23, 2026.</p>
      <p>
        Vexle is provided as a browser-based flag drawing game for entertainment, education, and casual daily
        play. By using the website, you agree to use it lawfully and in a way that does not interfere with the
        site or other players.
      </p>
      <p>
        You may play Vexle for personal use. You may share your own scores, drawings, or game
        results, but you should not copy, scrape, reverse engineer, overload, or misuse the website.
      </p>
      <p>
        Result and Recall links are optional, signed, and expire after 30 days. Daily Recall links hide
        all three answers until the UTC reset. Anyone who receives an active link can open its limited
        public result, so you are responsible for choosing where to send it.
      </p>
      <p>
        Vexle does not sell access or offer paid subscriptions or purchases. Advertising is not currently
        displayed. If advertising is introduced later, it will remain separate from gameplay, navigation,
        rewards, rankings, and private or capability pages. Sharing never unlocks game access, changes reward
        odds, or earns an advertising benefit; optional access comes only from server-verified play.
      </p>
      <p>
        Draw and Recall public rankings are optional and use separate visibility choices. Completing one mode
        or joining its board does not publish the other. You may remove either public listing at any time while
        keeping private scores. Public rows are limited to a moderated display name, score or points, aggregate
        Rank and streak, completed-day count, board position and an optional earned Sticker; answers, drawings,
        exact completion or response times and internal identifiers are not public ranking fields.
      </p>
      <p>
        A connected Vexle account may separately publish an unindexed Public Profile after explicitly
        confirming the listed disclosure. The Profile is not enabled by creating an account, choosing a ranking
        name, joining a board, accepting a Friend Invite, or entering a League. Anyone with its random link may
        view and reshare the published display name, verified aggregate progress, equipped earned Sticker, and
        current Trophy summaries. Drawings, exact play dates, Gallery data, relationships, account data, reward
        state, and access rights are not Public Profile fields. The owner may unpublish or rotate the link at any
        time, and previously shared links may then stop working immediately. Publishing, opening, copying,
        sharing, reporting, rotating, or unpublishing a Profile does not grant Growth, access, Packs, Archive
        Keys, Stickers, Trophies, referral credit, or improved reward odds.
      </p>
      <p>
        Party Draw and Recall are private room experiences for 2–6 players; Party Spy requires exactly four
        connected and Ready players. A room invite link and code are bearer capabilities, so you are responsible
        for choosing who receives them. Round drawings become visible to joined room members only after the
        applicable server lock. Spy roles and ballots remain private until that round&apos;s result. Party content is
        not published to Gallery, Ranking, Stats, World Map, or a public share page automatically. The Host may
        close the room; a player who leaves during a match loses unrevealed private drawing and ballot data.
        Party play offers no currency,
        referral credit, winner bonus, paid advantage, or guaranteed access benefit. Only a valid completed play
        may count once toward the same Growth access rules used by other eligible play.
      </p>
      <p>
        Party Recap gives match participants a private completed-round review. A public Recap is optional and may
        be created only by the Host after every participant explicitly consents to showing their Party display
        name and submitted artwork. Anyone who receives that unindexed capability link may view and reshare it
        until it expires. Any participant may withdraw consent, and the Host may replace or revoke the public link;
        either action can make a previously shared link stop working immediately. Recap sharing, copying, viewing,
        and downloading do not award Growth steps, improve access chances, grant Packs or collectibles, or create
        any paid or referral benefit.
      </p>
      <p>
        Private Recall analysis is a personal review of saved round, flag, Pack, and run-history data. It may
        show exact response times to your current browser or linked Vexle account, but it is not a public
        ranking, an official flag reference, or a reward decision. Viewing or expanding the analysis does not
        change Growth progress, reward odds, Archive Keys, Pack access, Stickers, or Trophies. Incomplete,
        damaged, or no-longer-verifiable historical records may be omitted instead of being recalculated with
        current content.
      </p>
      <p>
        Private Build Stats and history are a personal review of verified Classic Build runs. They may show
        countries, outcomes, attempt scores, shape results, feedback counts, and saved Pack version labels to
        the current browser or linked Vexle account. They are not a public ranking or reward decision.
        Build Stats sharing uses aggregate text and a locally rendered image, does not create a public Stats URL,
        and does not reveal country or attempt history. Viewing, filtering, expanding, copying, downloading, or
        sharing these records does not change Growth progress, reward odds, Archive Keys, Pack access, Stickers,
        or Trophies. Damaged, incomplete, or no-longer-verifiable records may be omitted rather than trusted or
        silently recalculated with current content.
      </p>
      <h2>Game Content</h2>
      <p>
        Vexle puzzles are based on flags and related visual references. We work to keep the game useful and
        accurate, but flag designs, names, political status, and related references can change over time or vary
        by source.
      </p>
      <p>
        The game is offered as a casual learning tool and should not be treated as an official government,
        legal, historical, or cartographic reference.
      </p>
      <h2>Availability</h2>
      <p>
        Vexle is provided as is and may change, pause, or stop operating at any time. We may update puzzles,
        gameplay, pages, features, or these terms as the site evolves.
      </p>
      <p>
        We try to keep the site reliable, but we do not guarantee uninterrupted access, perfect accuracy, or
        compatibility with every device, browser, or network.
      </p>
      <h2>Identity and Social Features</h2>
      <p>
        Vexle does not require an account. Players may create an optional account using one username or email login
        identifier and a password. Login identifiers are private sign-in data and are not automatically used as a
        public profile or Ranking name. Optional public Ranking names remain a separate consent choice.
        The same public display name may be used on both ranking boards, but Draw and Recall visibility remain
        independent. A merge keeps the destination choices and resets a source Recall public choice rather than
        inferring or broadening consent.
        If comments, profile discovery, or other public social features are introduced later, additional terms may apply.
      </p>
      <p>
        When a returning sign-in combines local browser data with a saved account, merges keep the destination
        Daily and Archive record where both sides contain the same date, combine collection and play-earned
        access, remove duplicate Daily progress events, and do not rerun saved random outcomes. Export is
        available for a connected profile. Account deletion permanently removes the canonical data and all
        linked browser sessions and cannot be undone.
      </p>
      <p>
        Connected profiles may review a private, bounded Activity inbox derived from existing Friend,
        Challenge, Rematch, and Private League state. An item is informational and may become unavailable when
        its private source expires, is removed, or is no longer visible. Vexle does not currently promise email,
        push, realtime delivery, or permanent notification history. Reading, refreshing, or opening an Activity
        item does not grant access, improve reward odds, create a relationship, accept a Challenge, join a
        League, publish content, or provide any paid or referral benefit.
      </p>
      <p>
        Do not use public display names, Friend Invites, Private Leagues, Party rooms, or other Vexle features to
        harass, impersonate, spam, threaten, or evade another player&apos;s safety choices. Connected profiles may
        report or block players encountered through Friends or a shared Private League. A connected non-owner
        may also report a currently published Public Profile, but the public Profile surface does not offer
        blocking. Blocking hides Friend
        identity and shared League identity between the two people, but it does not erase completed game facts,
        change League standings, or automatically revoke a separate Challenge, League, or Party capability.
        Reports are private submissions for later review; sending one does not guarantee a sanction and does not
        notify or publicly label the reported player. Safety actions do not grant rewards, access, referral
        credit, or improved unlock odds. Vexle may preserve minimal safety records as described in the Privacy
        Policy and may restrict abusive use when moderation operations are available.
      </p>
      <h2>Play Rewards</h2>
      <p>
        Server-verified play may increase a transparent probability of unlocking optional Growth Pack
        access, with a published guarantee. Milestone Packs and Archive Keys may also be granted by
        valid play. These access rights stay with the anonymous session or its connected Vexle account,
        cannot be transferred, and are not
        affected by sharing, invitations, or external actions. Duplicate, incomplete, implausibly fast,
        automated, or otherwise invalid results may
        be saved without increasing reward progress.
      </p>
      <p>
        Open Packs can be played immediately. Growth Packs require an active server-recorded access
        grant. Pack Draw, Recall, and Build scores update the same collection: a score of 85% or above
        earns that flag’s Sticker, and collecting every Sticker in a Pack earns its Trophy. Replaying a
        flag can improve its best score but cannot create duplicate Stickers or Trophies.
      </p>
      <p>
        A verified Draw score of 85% or higher can light the matching configured place on your World Map.
        Map progress, Stickers, and Trophies increase only through valid play, never through sharing. The Gallery remains
        private unless you deliberately create a signed link for one result. Equipping an earned Sticker may
        display it on ranking rows and result or map shares you choose to make public. You may independently share
        local text or image assets for a server-verified Sticker or current-version Trophy. Creating, copying,
        downloading, cancelling, or sharing those assets does not publish your Gallery or profile and cannot change
        Growth progress, reward odds, guarantees, Archive Keys, Pack access, Stickers, or Trophies.
      </p>
      <p>
        One Archive Key opens one completed historical Daily for the same anonymous session. Keys do not
        expire and cannot be transferred. An Archive result may be restored, included in Stats, replayed,
        or shared, but it never changes the original Daily ranking, percentile, or Streak and does not earn
        additional play rewards. Browsing dates, using month/status filters, searching a date or an already
        unlocked country, loading older dates, and opening a featured date are read-only. Locked countries remain
        hidden from search until this session has spent a Key to reveal that date.
      </p>
      <p>If you do not agree with these terms, please stop using the website.</p>
    </ContentPage>
  );
}
