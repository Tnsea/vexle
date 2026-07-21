import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();

async function source(path: string) {
  return readFile(join(root, path), "utf8");
}

test("Party public and private pages keep their SEO boundaries separate", async () => {
  const [publicPage, privatePage, recapPage, sitemap, nextConfig, analytics] = await Promise.all([
    source("src/app/party/page.tsx"),
    source("src/app/party/[token]/page.tsx"),
    source("src/app/party/recap/[token]/page.tsx"),
    source("src/app/sitemap.ts"),
    source("next.config.ts"),
    source("src/lib/analytics.ts"),
  ]);

  assert.match(publicPage, /alternates:\s*\{\s*canonical:\s*"\/party\/"/);
  assert.match(publicPage, /<PartyLanding\s*\/>/);
  assert.match(publicPage, /active="party"/);
  assert.match(privatePage, /dynamic\s*=\s*"force-dynamic"/);
  assert.match(privatePage, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false/);
  assert.match(privatePage, /alternates:\s*\{\s*canonical:\s*null/);
  assert.match(privatePage, /referrer:\s*"no-referrer"/);
  assert.doesNotMatch(privatePage, /generateMetadata|fetch\(/);
  assert.match(recapPage, /dynamic\s*=\s*"force-dynamic"/);
  assert.match(recapPage, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false/);
  assert.match(recapPage, /alternates:\s*\{\s*canonical:\s*null/);
  assert.match(recapPage, /referrer:\s*"no-referrer"/);
  assert.match(recapPage, /<PartyRecapLanding key=\{token\} token=\{token\}/);
  assert.doesNotMatch(recapPage, /generateMetadata|fetch\(/);
  assert.doesNotMatch(sitemap, /\$\{SITE_URL\}\/party\//);
  assert.doesNotMatch(sitemap, /party\/recap|party\/\$\{|party\/\[token\]/);
  assert.match(nextConfig, /source:\s*"\/party\/:token"[\s\S]*?noindex, nofollow, noarchive, nosnippet/);
  assert.match(nextConfig, /source:\s*"\/party\/recap\/:token"[\s\S]*?noindex, nofollow, noarchive, nosnippet/);
  assert.doesNotMatch(nextConfig, /source:\s*"\/party\/:path\*"/);
  assert.match(analytics, /safePath\s*!==\s*"\/party"[\s\S]*?startsWith\("\/party\/"\)/);
});

test("Party UI implements private rooms and explicit consented Recap sharing", async () => {
  const [landing, invite, lobby, recapPanel, recapView, recapLanding, recapCard, game, styles, privacy, terms] = await Promise.all([
    source("src/components/PartyLanding.tsx"),
    source("src/components/PartyInviteLanding.tsx"),
    source("src/components/PartyLobby.tsx"),
    source("src/components/PartyRecapPanel.tsx"),
    source("src/components/PartyRecapView.tsx"),
    source("src/components/PartyRecapLanding.tsx"),
    source("src/lib/party-recap-card.ts"),
    source("src/components/FlagGame.tsx"),
    source("src/app/globals.css"),
    source("src/app/privacy/page.tsx"),
    source("src/app/terms/page.tsx"),
  ]);

  assert.equal((landing.match(/<h1\b/g) ?? []).length, 1);
  assert.match(landing, /Create private room/);
  assert.match(landing, /Join by code/);
  assert.match(landing, /Draw Battle/);
  assert.match(landing, /Recall Battle/);
  assert.match(landing, /Spy for a four-player secret-role flag/);
  assert.match(landing, /Four players draw one assigned region each, then privately vote/);
  assert.match(landing, /Easy 3\.5s · Medium 2\.5s · Hard 1\.5s/);
  assert.match(landing, /never enter Gallery, Ranking or public\s+sharing automatically/);
  assert.match(invite, /window\.localStorage\.getItem/);
  assert.match(invite, /PartyLobby initialState=\{lobby\}/);
  assert.match(invite, /preview\.invite\.recallDifficulty/);
  assert.match(invite, /preview\?\.invite\.mode === "Spy"/);
  assert.match(invite, /preview\.invite\.poolTitle/);
  assert.match(invite, /preview\.invite\.poolFlagCount/);
  assert.match(lobby, /state\.lobby\.status === "lobby"/);
  assert.match(lobby, /state\.lobby\.status === "round-active"/);
  assert.match(lobby, /state\.lobby\.status === "round-result"/);
  assert.match(lobby, /state\.lobby\.status === "completed"/);
  assert.match(lobby, /state\.lobby\.status === "closed"/);
  assert.match(lobby, /new EventSource/);
  assert.match(lobby, /window\.setInterval\(heartbeat, 5_000\)/);
  assert.match(lobby, /window\.setTimeout\([\s\S]*?750\)/);
  assert.match(lobby, /className="countdown/);
  assert.match(lobby, /aria-live="polite"/);
  assert.match(lobby, /<dialog className="modal"/);
  assert.match(lobby, /md:hidden/);
  assert.match(lobby, /party-result-desktop/);
  assert.match(lobby, /party-final-desktop/);
  assert.match(lobby, /Share private invite/);
  assert.match(lobby, /"lobby\.configured"/);
  assert.match(lobby, /"spy\.vote\.received"/);
  assert.match(lobby, /Room settings changed\. Every player needs to confirm Ready again/);
  assert.match(lobby, /<legend className="fieldset-legend">Flag pool<\/legend>/);
  assert.match(lobby, /state\.viewer\.poolOptions/);
  assert.match(lobby, /state\.lobby\.pool\.id === pool\.id/);
  assert.match(lobby, /Play-unlocked Growth Pack/);
  assert.match(lobby, /Party-only world set/);
  assert.match(lobby, /Keep playing to unlock more Growth Pack pools/);
  assert.match(lobby, /href="\/growth\/"/);
  assert.match(lobby, /pool\.flagCount/);
  assert.match(lobby, /min-h-11 h-auto/);
  assert.match(lobby, /recallPhase === "preparing"/);
  assert.match(lobby, /recallPhase === "memorizing"/);
  assert.match(lobby, /Drawing is open/);
  assert.match(lobby, /<FlagThumbnail/);
  assert.match(lobby, /The flag flashes once for everyone/);
  assert.match(lobby, /battleMode: state\.lobby\.mode/);
  assert.match(lobby, /viewerRole === "spy"/);
  assert.match(lobby, /viewerBriefingTarget/);
  assert.match(lobby, /<SpyComposite/);
  assert.match(lobby, /Lock my vote/);
  assert.match(lobby, /Other ballots stay hidden until the result/);
  assert.match(lobby, /party-spy-result-title/);
  assert.match(lobby, /<PartyRecapPanel lobbyId=\{state\.lobby\.id\}/);
  assert.doesNotMatch(lobby, /ShareCenter|createShare|sharePartyRecap/);
  assert.match(recapPanel, /Review full recap/);
  assert.match(recapPanel, /Ready acknowledgement did not grant this consent/);
  assert.match(recapPanel, /Other players' individual consent states remain private/);
  assert.match(recapPanel, /Publish public recap/);
  assert.match(recapPanel, /Replace public link/);
  assert.match(recapPanel, /Revoke public link/);
  assert.equal((recapPanel.match(/<dialog className="modal"/g) ?? []).length, 5);
  assert.match(recapView, /<details className="collapse collapse-arrow/);
  assert.match(recapView, /Individual ballots stay private/);
  assert.match(recapView, /Share recap/);
  assert.match(recapView, /Copy link & text/);
  assert.match(recapView, /Download recap card/);
  assert.match(recapView, /<fieldset className="fieldset mt-2">/);
  assert.doesNotMatch(recapView, /form-control|label-text|textarea-bordered/);
  assert.match(recapLanding, /every participant's consent/);
  assert.match(recapLanding, /fetch\(`\/api\/v1\/party\/recaps\/\$\{encodeURIComponent\(token\)\}`/);
  assert.match(recapCard, /PARTY_RECAP_CARD_WIDTH = 1080/);
  assert.match(recapCard, /PARTY_RECAP_CARD_HEIGHT = 1350/);
  assert.doesNotMatch(`${recapPanel}\n${recapView}\n${recapLanding}`, /growth\/|collectible|checkout|subscription|purchase/i);
  assert.match(game, /!party && !challenge && !revealed && mode === "practice"/);
  assert.match(game, /party\?\.battleMode === "spy" && party\.drawingRegion/);
  assert.match(game, /Lock my region/);
  assert.match(styles, /@media \(max-width: 390px\)[\s\S]*?party-private-page-shell/);
  assert.match(privacy, /Party Draw, Recall, and Spy rooms use a private invite capability/);
  assert.match(privacy, /current drafts, other ballots, the Spy\s+identity/);
  assert.match(privacy, /every participant explicitly consents/i);
  assert.match(privacy, /withdraw[\s\S]*?public recap/i);
  assert.match(terms, /Party Spy requires exactly four/);
  assert.match(terms, /Party Recap/i);
  assert.match(terms, /revoke.*public link/i);
});
