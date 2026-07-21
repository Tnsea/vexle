import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import { stableCanonicalJson } from "@/lib/flag-model";
import { SITE_URL } from "@/lib/site";
import type { AccountOAuthProvider } from "@/types/api";

export type { AccountOAuthProvider } from "@/types/api";

export const OAUTH_ACCOUNT_RULES_VERSION = "oauth-account-v1" as const;
export const OAUTH_ATTEMPT_COOKIE = "vexle_oauth_attempt";
export const OAUTH_REVIEW_COOKIE = "vexle_oauth_review";
export const OAUTH_ATTEMPT_TTL_MS = 10 * 60_000;
export const OAUTH_REVIEW_TTL_MS = 10 * 60_000;

const DEVELOPMENT_ACCOUNT_SECRET = "vexle-local-account-secret-change-before-production";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUBJECT_HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;

export interface OAuthAttemptTicket {
  readonly version: typeof OAUTH_ACCOUNT_RULES_VERSION;
  readonly kind: "attempt";
  readonly attemptId: string;
  readonly provider: AccountOAuthProvider;
  readonly sourceSessionId: string;
  readonly verifier: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export interface OAuthReviewTicket {
  readonly version: typeof OAUTH_ACCOUNT_RULES_VERSION;
  readonly kind: "review";
  readonly provider: AccountOAuthProvider;
  readonly sourceSessionId: string;
  readonly subjectHash: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export class OAuthAccountError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "OAuthAccountError";
  }
}

function accountSecret() {
  const configured = process.env.VEXLE_ACCOUNT_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_ACCOUNT_SECRET;
  }
  throw new OAuthAccountError(
    503,
    "OAUTH_NOT_CONFIGURED",
    "OAuth sign-in is not configured on this server.",
  );
}

export function isAccountOAuthProvider(value: unknown): value is AccountOAuthProvider {
  return value === "google" || value === "apple";
}

function explicitProviderEnabled(provider: AccountOAuthProvider) {
  return process.env[`VEXLE_OAUTH_${provider.toUpperCase()}_ENABLED`] === "1";
}

function validSupabaseAuthConfiguration() {
  const rawUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!rawUrl || !key || key.length < 20 || key.length > 4096 || /\s/.test(key)) return null;
  try {
    const url = new URL(rawUrl);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && !local)) {
      return null;
    }
    return { url: url.origin, key };
  } catch {
    return null;
  }
}

export function accountOAuthAvailability() {
  const configured = validSupabaseAuthConfiguration() !== null;
  return Object.freeze({
    google: configured && explicitProviderEnabled("google"),
    apple: false,
  });
}

function requireOAuthConfiguration(provider: AccountOAuthProvider) {
  const availability = accountOAuthAvailability();
  const configuration = validSupabaseAuthConfiguration();
  if (!configuration || !availability[provider]) {
    throw new OAuthAccountError(
      503,
      "OAUTH_PROVIDER_UNAVAILABLE",
      `${provider === "google" ? "Google" : "Apple"} sign-in is not available.`,
    );
  }
  return configuration;
}

function hmac(domain: string, value: string) {
  return createHmac("sha256", accountSecret())
    .update(`${domain}:${OAUTH_ACCOUNT_RULES_VERSION}:${value}`, "utf8")
    .digest("base64url");
}

function safeEqual(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function signedTicket(payload: OAuthAttemptTicket | OAuthReviewTicket) {
  const encoded = Buffer.from(stableCanonicalJson(payload), "utf8").toString("base64url");
  return `${encoded}.${hmac(`oauth-${payload.kind}`, encoded)}`;
}

function parsedTicket(token: string, kind: "attempt" | "review") {
  if (token.length < 80 || token.length > 2400 || !/^[A-Za-z0-9_.-]+$/.test(token)) {
    throw new OAuthAccountError(400, "OAUTH_TICKET_INVALID", "The OAuth handoff is invalid.");
  }
  const parts = token.split(".");
  if (parts.length !== 2 || !safeEqual(parts[1]!, hmac(`oauth-${kind}`, parts[0]!))) {
    throw new OAuthAccountError(400, "OAUTH_TICKET_INVALID", "The OAuth handoff is invalid.");
  }
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(parts[0]!, "base64url").toString("utf8"));
  } catch {
    throw new OAuthAccountError(400, "OAUTH_TICKET_INVALID", "The OAuth handoff is invalid.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new OAuthAccountError(400, "OAUTH_TICKET_INVALID", "The OAuth handoff is invalid.");
  }
  return value as Record<string, unknown>;
}

function validTicketTime(issuedAt: unknown, expiresAt: unknown, now: number, maximumTtl: number) {
  return Number.isSafeInteger(issuedAt) &&
    Number.isSafeInteger(expiresAt) &&
    (issuedAt as number) >= 0 &&
    (expiresAt as number) > (issuedAt as number) &&
    (expiresAt as number) - (issuedAt as number) === maximumTtl &&
    now >= (issuedAt as number) - 30_000 &&
    now < (expiresAt as number);
}

export function createOAuthAttemptTicket(
  provider: AccountOAuthProvider,
  sourceSessionId: string,
  now = Date.now(),
) {
  if (!UUID_PATTERN.test(sourceSessionId) || !Number.isSafeInteger(now) || now < 0) {
    throw new OAuthAccountError(400, "OAUTH_ATTEMPT_INVALID", "The OAuth attempt is invalid.");
  }
  const verifier = randomBytes(48).toString("base64url");
  const ticket: OAuthAttemptTicket = Object.freeze({
    version: OAUTH_ACCOUNT_RULES_VERSION,
    kind: "attempt",
    attemptId: randomUUID(),
    provider,
    sourceSessionId,
    verifier,
    issuedAt: now,
    expiresAt: now + OAUTH_ATTEMPT_TTL_MS,
  });
  return Object.freeze({ ticket, token: signedTicket(ticket) });
}

export function verifyOAuthAttemptTicket(
  token: string,
  input: {
    attemptId: string;
    provider?: AccountOAuthProvider;
    sourceSessionId: string;
    now?: number;
  },
) {
  const value = parsedTicket(token, "attempt");
  const now = input.now ?? Date.now();
  if (
    value.version !== OAUTH_ACCOUNT_RULES_VERSION ||
    value.kind !== "attempt" ||
    value.attemptId !== input.attemptId ||
    !UUID_PATTERN.test(String(value.attemptId)) ||
    !isAccountOAuthProvider(value.provider) ||
    (input.provider !== undefined && value.provider !== input.provider) ||
    value.sourceSessionId !== input.sourceSessionId ||
    !UUID_PATTERN.test(String(value.sourceSessionId)) ||
    typeof value.verifier !== "string" ||
    !PKCE_VERIFIER_PATTERN.test(value.verifier) ||
    !validTicketTime(value.issuedAt, value.expiresAt, now, OAUTH_ATTEMPT_TTL_MS)
  ) {
    throw new OAuthAccountError(400, "OAUTH_ATTEMPT_INVALID", "The OAuth attempt is invalid or expired.");
  }
  return Object.freeze(value as unknown as OAuthAttemptTicket);
}

export function createOAuthReviewTicket(
  provider: AccountOAuthProvider,
  subjectHash: string,
  sourceSessionId: string,
  now = Date.now(),
) {
  if (
    !SUBJECT_HASH_PATTERN.test(subjectHash) ||
    !UUID_PATTERN.test(sourceSessionId) ||
    !Number.isSafeInteger(now) ||
    now < 0
  ) {
    throw new OAuthAccountError(400, "OAUTH_REVIEW_INVALID", "The OAuth review is invalid.");
  }
  const ticket: OAuthReviewTicket = Object.freeze({
    version: OAUTH_ACCOUNT_RULES_VERSION,
    kind: "review",
    provider,
    sourceSessionId,
    subjectHash,
    issuedAt: now,
    expiresAt: now + OAUTH_REVIEW_TTL_MS,
  });
  return Object.freeze({ ticket, token: signedTicket(ticket) });
}

export function verifyOAuthReviewTicket(
  token: string,
  sourceSessionId: string,
  now = Date.now(),
) {
  const value = parsedTicket(token, "review");
  if (
    value.version !== OAUTH_ACCOUNT_RULES_VERSION ||
    value.kind !== "review" ||
    !isAccountOAuthProvider(value.provider) ||
    value.sourceSessionId !== sourceSessionId ||
    !UUID_PATTERN.test(String(value.sourceSessionId)) ||
    typeof value.subjectHash !== "string" ||
    !SUBJECT_HASH_PATTERN.test(value.subjectHash) ||
    !validTicketTime(value.issuedAt, value.expiresAt, now, OAUTH_REVIEW_TTL_MS)
  ) {
    throw new OAuthAccountError(400, "OAUTH_REVIEW_INVALID", "The OAuth review is invalid or expired.");
  }
  return Object.freeze(value as unknown as OAuthReviewTicket);
}

export function oauthCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/account/oauth",
    maxAge,
  };
}

export function oauthCallbackOrigin(requestOrigin: string) {
  let origin: URL;
  try {
    origin = new URL(requestOrigin);
  } catch {
    throw new OAuthAccountError(400, "OAUTH_ORIGIN_INVALID", "The OAuth origin is invalid.");
  }
  const local = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
  if (process.env.NODE_ENV === "production") return new URL(SITE_URL).origin;
  return local ? origin.origin : new URL(SITE_URL).origin;
}

export function oauthAuthorizationUrl(
  ticket: OAuthAttemptTicket,
  requestOrigin: string,
) {
  const configuration = requireOAuthConfiguration(ticket.provider);
  const callback = new URL("/api/v1/account/oauth/callback", oauthCallbackOrigin(requestOrigin));
  callback.searchParams.set("attempt", ticket.attemptId);
  const challenge = createHash("sha256").update(ticket.verifier, "utf8").digest("base64url");
  const authorization = new URL("/auth/v1/authorize", configuration.url);
  authorization.searchParams.set("provider", ticket.provider);
  authorization.searchParams.set("redirect_to", callback.toString());
  authorization.searchParams.set("code_challenge", challenge);
  authorization.searchParams.set("code_challenge_method", "s256");
  return authorization;
}

export function oauthSubjectHash(provider: AccountOAuthProvider, rawSubject: string) {
  if (rawSubject.length < 1 || rawSubject.length > 512 || /\s/.test(rawSubject)) {
    throw new OAuthAccountError(502, "OAUTH_IDENTITY_INVALID", "The OAuth identity is invalid.");
  }
  return hmac(`oauth-subject-${provider}`, rawSubject);
}

async function boundedResponseText(response: Response, maxBytes: number) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maxBytes)) {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider response was too large.");
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider returned an empty response.");
  }
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider response was too large.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof OAuthAccountError) throw error;
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider response could not be read.");
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider returned invalid text.");
  }
}

export async function exchangeOAuthAuthorizationCode(
  input: {
    provider: AccountOAuthProvider;
    code: string;
    verifier: string;
  },
  fetcher: typeof fetch = fetch,
) {
  const configuration = requireOAuthConfiguration(input.provider);
  if (
    input.code.length < 8 ||
    input.code.length > 2048 ||
    /\s/.test(input.code) ||
    !PKCE_VERIFIER_PATTERN.test(input.verifier)
  ) {
    throw new OAuthAccountError(400, "OAUTH_CODE_INVALID", "The OAuth authorization code is invalid.");
  }
  let response: Response;
  try {
    response = await fetcher(`${configuration.url}/auth/v1/token?grant_type=pkce`, {
      method: "POST",
      headers: {
        apikey: configuration.key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ auth_code: input.code, code_verifier: input.verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider could not be reached.");
  }
  if (!response.ok) {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider rejected the sign-in.");
  }
  const text = await boundedResponseText(response, 65_536);
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new OAuthAccountError(502, "OAUTH_EXCHANGE_FAILED", "The OAuth provider returned an invalid response.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new OAuthAccountError(502, "OAUTH_IDENTITY_INVALID", "The OAuth identity is invalid.");
  }
  const user = (payload as Record<string, unknown>).user;
  if (!user || typeof user !== "object" || Array.isArray(user)) {
    throw new OAuthAccountError(502, "OAUTH_IDENTITY_INVALID", "The OAuth identity is invalid.");
  }
  const identities = (user as Record<string, unknown>).identities;
  if (!Array.isArray(identities)) {
    throw new OAuthAccountError(502, "OAUTH_IDENTITY_INVALID", "The OAuth identity is invalid.");
  }
  const identity = identities.find((candidate) =>
    Boolean(candidate) &&
      typeof candidate === "object" &&
      !Array.isArray(candidate) &&
      (candidate as Record<string, unknown>).provider === input.provider,
  ) as Record<string, unknown> | undefined;
  const subject = identity?.id;
  if (typeof subject !== "string") {
    throw new OAuthAccountError(502, "OAUTH_IDENTITY_INVALID", "The selected provider identity is missing.");
  }
  return Object.freeze({
    provider: input.provider,
    subjectHash: oauthSubjectHash(input.provider, subject),
  });
}

export function oauthReviewDigest(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value), "utf8").digest("hex")}` as const;
}
