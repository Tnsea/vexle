# GrowthRewardPanel Specification

## Overview

- Target files: `src/components/GrowthRewardPanel.tsx`, `src/server/growth-service.ts`, `src/lib/growth-rewards.ts`.
- Rules version: `growth-v2`.
- Scope: shared valid-play display and permanent anonymous-session Growth Pack claim flow.

## Rules

- Daily Draw, Recall, and Build add 2 steps once; Practice variants add 1 and share a 6-step UTC-day cap.
- Each valid completion creates one idempotent decision. At `k=1..11`, chance is `8% + 4% × (k-1)`; at `k>=12`, the decision is guaranteed.
- The server generates a cryptographic roll and candidate order. The client never submits probability, roll, candidate, guarantee, or access state.
- Six lifetime steps grant the starter Pack without resetting `k`; five valid plays grant one Archive Key.
- A hit reserves up to three unowned, unreserved Pack candidates. Claiming one writes a permanent `access_grants` row and is idempotent.
- Sharing, invitations, and external actions are not accepted inputs and do not change odds.

## UI

- Alert explains whether the result counted and, after a valid miss, the saved probability used.
- Native daisyUI Progress shows `k / 12`, with next probability, guarantee distance, and Practice daily usage in text.
- Badge shows Archive Key balance; separate success Alerts disclose starter Pack and newly earned keys.
- Each pending claim uses up to three bordered Cards with one default Button per candidate.
- Claimed and milestone Packs appear in a disclosure list with grant source.
- At 720px candidates stack; at 540px headings and owned rows stack. At 375px the visible card is 346px wide with no root overflow.

## Recovery and Errors

- Mount fetches `GET /api/v1/growth`; the result award is a fallback while the state request resolves.
- Claim uses same-origin `POST /api/v1/growth/claims/:claimId`; a server conflict remains visible and does not remove other candidates.
- Pending claims survive refresh. A duplicate claim returns the original grant.
- Session deletion removes progress, events, claims, keys, and grants.
