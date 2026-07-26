# Vexle AdSense Readiness

- Status: implementation prepared; ad serving remains disabled
- Last updated: 2026-07-26
- Live audit: `outputs/adsense-audit-vexle-2026-07-23.md`

## Decision

Do not enable ad requests or apply for review until every external gate below is confirmed. The repository now
supports ownership verification and `ads.txt` without inventing an account identifier, but it intentionally
contains no AdSense ad-serving script or ad unit.

The automated precheck's low-value-content conclusion is not supported by its own sample: it measured 1,699–2,435
words on the core sampled guide pages. The current worktree has 120 published country guides with 1,200–1,500 editorial words,
country-specific sections, a playable practice task, source links, review records, unique metadata, and a
cross-page duplicate-copy gate. New filler pages or unsupported statistics must not be manufactured to increase
URL count.

## Implemented safeguards

- `VEXLE_ADSENSE_PUBLISHER_ID` accepts only `pub-` or `ca-pub-` followed by 16 digits.
- A valid ID adds the `google-adsense-account` verification meta value.
- `/ads.txt` returns `404` and `no-store` when the ID is absent or invalid.
- With a valid ID, `/ads.txt` returns exactly the Google seller line for that publisher:
  `google.com, pub-{16-digit-account-id}, DIRECT, f08c47fec0942fa0`.
- No placeholder publisher ID is committed.
- No `adsbygoogle` or AdSense serving script is loaded.
- The future ad policy denies every route by default. Only a manually placed slot inside a published country
  guide's sourced editorial section can be considered.
- Drawing workspaces, result controls, homepage game surfaces, account pages, private Stats/Gallery/Map/Growth/
  Archive pages, legal pages, operator pages, UGC surfaces, and token/capability routes remain ineligible.
- Optional Google Analytics does not load until the browser grants analytics consent. Advertising-related Consent
  Mode signals remain denied.
- Privacy and Terms disclose the current no-ad state, future Google advertising cookies and identifiers,
  personalized-ad choices, PII exclusions, private-route exclusions, and certified-CMP gate.
- Sitemap URLs, canonicals, structured breadcrumbs, and internal links use the slashless URLs that return `200`
  in production.
- Country-guide validation aligns each page to one `how to draw the {country} flag` intent in the title,
  description, H1, one H2, and two to three natural prose uses. It also keeps the 1,200–1,500 editorial word
  range, unique metadata, primary sources, sentence-level repetition protection, and cross-page originality checks.

## External gates the owner must confirm

| Requirement | How to confirm | Pass evidence |
| --- | --- | --- |
| Applicant age | Confirm the payee is at least 18, or the account is held by a parent/guardian. | Account holder/payee record. |
| Duplicate account | In AdSense, confirm the same payee does not have another AdSense account. Add this site to the existing account if one exists. | AdSense account page. |
| Domain control | Confirm `vexle.net` registration and DNS are controlled by the applicant or represented organization. | Registrar/DNS access. |
| Publisher identity | Obtain the publisher ID from AdSense Account → Settings → Account information. Never copy an example ID. | Real `pub-` plus 16 digits. |
| Support contact | Set `VEXLE_SUPPORT_EMAIL` to a monitored, verified mailbox before review. | `/contact` displays a working mail link and a test message is received. |
| Public operator | Publish the real operator/legal name and jurisdiction on About or the required legal notice. Do not use a fabricated person or address. | Production About/legal page. |
| Site verification | Add `vexle.net` in AdSense Sites, set the real publisher ID, deploy, and confirm the verification meta is visible in page source. | AdSense shows ownership verified. |
| ads.txt | After the real publisher ID is configured, open `/ads.txt` and compare it character-for-character with the line supplied by AdSense. | HTTP `200` and AdSense status `Authorized`. |
| Certified CMP | Configure Google Privacy & messaging or another currently Google-certified TCF CMP. The local analytics choice is not a substitute for an AdSense-certified CMP. | EEA/UK/Swiss test shows the certified message and valid TCF string. |
| TCF version | Confirm the chosen CMP is operating on the currently required IAB TCF version before ad requests are enabled. | CMP diagnostics/current certification. |
| Traffic quality | Review acquisition reports for paid-to-click, traffic exchange, bots, spam mail, spam comments, or unexplained spikes. Stop suspect sources. | Clean source/medium report and bot review. |
| Invalid traffic conduct | Confirm all operators and testers know never to click live ads, ask for clicks, or automate impressions. | Written operating rule. |
| Child-directed treatment | Decide, with appropriate legal review, whether any surface is directed to children and configure ad treatment accordingly. | Documented classification and AdSense settings. |
| Precise location | Confirm no browser geolocation request is added. If that changes, update notice and consent before release. | Code/browser permission review. |
| Ad request PII | Inspect network requests and confirm URLs, page titles, data attributes, and ad parameters contain no email, username, public display name, tokens, or other PII. | Sanitized production network capture. |
| Traffic regions | Review traffic by country and apply all relevant consent and privacy obligations, not only EEA/UK/Switzerland. | Analytics/server region summary and compliance decision. |
| Site review | Request review only after the deployed site, privacy choices, contact method, operator identity, CMP, meta verification, and `ads.txt` all pass. | AdSense Sites status progresses to review/ready. |

## Future ad-placement contract

1. Keep Auto ads disabled unless every generated placement is manually verified not to enter the game, navigation,
   result, account, private, capability, legal, or UGC surfaces.
2. Use manual ad units only inside the long-form editorial portion of an eligible country guide.
3. Keep ads visually separated from drawing controls and label them only with a neutral label such as
   `Advertisement`.
4. Do not use sticky, overlay, popup, interstitial, rewarded, share-to-reward, or click-incentive patterns.
5. Do not send an ad request until the applicable CMP state is available.
6. Re-run mobile and desktop checks for overlap, accidental clicks, CLS, and content-to-ad balance before release.
7. A future ad-serving implementation is a separate product change and requires tests, privacy review, and explicit
   release authorization.

## Official references

- [Google AdSense required privacy content](https://support.google.com/adsense/answer/1348695)
- [Google consent requirements for publishers](https://support.google.com/adsense/answer/13554116)
- [Google ads.txt guide](https://support.google.com/adsense/answer/12171612)
- [Find the AdSense publisher ID](https://support.google.com/adsense/answer/105516)
