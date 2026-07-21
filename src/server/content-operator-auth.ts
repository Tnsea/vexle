import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import { stableCanonicalJson } from "@/lib/flag-model";
import { SITE_URL } from "@/lib/site";
import {
  CONTENT_OPERATOR_RULES_VERSION,
  CONTENT_OPERATOR_PROVIDERS,
  type ContentOperatorProvider,
} from "@/lib/content-release-workflow";

export const CONTENT_OPERATOR_ATTEMPT_COOKIE = "vexle_content_operator_attempt";
export const CONTENT_OPERATOR_SESSION_COOKIE = "vexle_content_operator";
export const CONTENT_OPERATOR_ATTEMPT_TTL_MS = 10 * 60_000;
export const CONTENT_OPERATOR_SESSION_TTL_MS = 8 * 60 * 60_000;

const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const SUBJECT_HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ContentOperatorOAuthAttempt {
  readonly version: typeof CONTENT_OPERATOR_RULES_VERSION;
  readonly kind: "operator-oauth-attempt";
  readonly attemptId: string;
  readonly provider: ContentOperatorProvider;
  readonly verifier: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export class ContentOperatorAuthError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentOperatorAuthError";
  }
}

function configuredOperatorSecret() {
  const secret = process.env.VEXLE_CONTENT_OPERATOR_SECRET;
  return secret && secret.length >= 32 && secret.length <= 4096 && !/\s/.test(secret)
    ? secret
    : null;
}

function operatorSecret() {
  const secret = configuredOperatorSecret();
  if (!secret) {
    throw new ContentOperatorAuthError(
      503,
      "CONTENT_OPERATOR_NOT_CONFIGURED",
      "Content operator access is not configured.",
    );
  }
  return secret;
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
    return Object.freeze({ url: url.origin, key });
  } catch {
    return null;
  }
}

export function isContentOperatorProvider(value: unknown): value is ContentOperatorProvider {
  return typeof value === "string" && CONTENT_OPERATOR_PROVIDERS.includes(value as ContentOperatorProvider);
}

export function contentOperatorOAuthAvailability() {
  const configured = configuredOperatorSecret() !== null && validSupabaseAuthConfiguration() !== null;
  return Object.freeze({
    google: configured && process.env.VEXLE_CONTENT_OAUTH_GOOGLE_ENABLED === "1",
    apple: configured && process.env.VEXLE_CONTENT_OAUTH_APPLE_ENABLED === "1",
  });
}

function requireProvider(provider: ContentOperatorProvider) {
  const configuration = validSupabaseAuthConfiguration();
  if (!configuration || !contentOperatorOAuthAvailability()[provider]) {
    throw new ContentOperatorAuthError(
      503,
      "CONTENT_OPERATOR_PROVIDER_UNAVAILABLE",
      "That operator sign-in provider is unavailable.",
    );
  }
  return configuration;
}

function operatorHmac(domain: string, value: string) {
  return createHmac("sha256", operatorSecret())
    .update(`${domain}:${CONTENT_OPERATOR_RULES_VERSION}:${value}`, "utf8")
    .digest("base64url");
}

function safeEqual(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function signAttempt(ticket: ContentOperatorOAuthAttempt) {
  const payload = Buffer.from(stableCanonicalJson(ticket), "utf8").toString("base64url");
  return `${payload}.${operatorHmac("operator-oauth-attempt", payload)}`;
}

export function createContentOperatorOAuthAttempt(
  provider: ContentOperatorProvider,
  now = Date.now(),
) {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in attempt is invalid.");
  }
  requireProvider(provider);
  const ticket: ContentOperatorOAuthAttempt = Object.freeze({
    version: CONTENT_OPERATOR_RULES_VERSION,
    kind: "operator-oauth-attempt",
    attemptId: randomUUID(),
    provider,
    verifier: randomBytes(48).toString("base64url"),
    issuedAt: now,
    expiresAt: now + CONTENT_OPERATOR_ATTEMPT_TTL_MS,
  });
  return Object.freeze({ ticket, token: signAttempt(ticket) });
}

export function verifyContentOperatorOAuthAttempt(
  token: string,
  attemptId: string,
  now = Date.now(),
) {
  if (token.length < 80 || token.length > 2400 || !/^[A-Za-z0-9_.-]+$/.test(token)) {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in attempt is invalid.");
  }
  const parts = token.split(".");
  if (
    parts.length !== 2 ||
    !safeEqual(parts[1]!, operatorHmac("operator-oauth-attempt", parts[0]!))
  ) {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in attempt is invalid.");
  }
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(parts[0]!, "base64url").toString("utf8"));
  } catch {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in attempt is invalid.");
  }
  const ticket = value as Partial<ContentOperatorOAuthAttempt>;
  if (
    !ticket ||
    typeof ticket !== "object" ||
    ticket.version !== CONTENT_OPERATOR_RULES_VERSION ||
    ticket.kind !== "operator-oauth-attempt" ||
    ticket.attemptId !== attemptId ||
    !UUID_PATTERN.test(String(ticket.attemptId)) ||
    !isContentOperatorProvider(ticket.provider) ||
    typeof ticket.verifier !== "string" ||
    !PKCE_VERIFIER_PATTERN.test(ticket.verifier) ||
    !Number.isSafeInteger(ticket.issuedAt) ||
    !Number.isSafeInteger(ticket.expiresAt) ||
    ticket.expiresAt! - ticket.issuedAt! !== CONTENT_OPERATOR_ATTEMPT_TTL_MS ||
    now < ticket.issuedAt! - 30_000 ||
    now >= ticket.expiresAt!
  ) {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in attempt is invalid or expired.");
  }
  return Object.freeze(ticket as ContentOperatorOAuthAttempt);
}

export function contentOperatorCallbackOrigin(requestOrigin: string) {
  let origin: URL;
  try {
    origin = new URL(requestOrigin);
  } catch {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ORIGIN_INVALID", "The callback origin is invalid.");
  }
  const local = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
  if (process.env.NODE_ENV === "production") return new URL(SITE_URL).origin;
  return local ? origin.origin : new URL(SITE_URL).origin;
}

export function contentOperatorAuthorizationUrl(
  ticket: ContentOperatorOAuthAttempt,
  requestOrigin: string,
) {
  const configuration = requireProvider(ticket.provider);
  const callback = new URL(
    "/api/v1/ops/content/oauth/callback",
    contentOperatorCallbackOrigin(requestOrigin),
  );
  callback.searchParams.set("attempt", ticket.attemptId);
  const authorization = new URL("/auth/v1/authorize", configuration.url);
  authorization.searchParams.set("provider", ticket.provider);
  authorization.searchParams.set("redirect_to", callback.toString());
  authorization.searchParams.set(
    "code_challenge",
    createHash("sha256").update(ticket.verifier, "utf8").digest("base64url"),
  );
  authorization.searchParams.set("code_challenge_method", "s256");
  return authorization;
}

async function boundedText(response: Response, maximum: number) {
  const declared = response.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maximum)) {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximum) {
        await reader.cancel().catch(() => undefined);
        throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof ContentOperatorAuthError) throw error;
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
  }
}

export function contentOperatorSubjectHash(provider: ContentOperatorProvider, rawSubject: string) {
  if (rawSubject.length < 1 || rawSubject.length > 512 || /\s/.test(rawSubject)) {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_IDENTITY_INVALID", "The operator identity is invalid.");
  }
  return operatorHmac(`operator-subject-${provider}`, rawSubject);
}

export async function exchangeContentOperatorAuthorizationCode(
  input: { provider: ContentOperatorProvider; code: string; verifier: string },
  fetcher: typeof fetch = fetch,
) {
  const configuration = requireProvider(input.provider);
  if (
    input.code.length < 8 || input.code.length > 2048 || /\s/.test(input.code) ||
    !PKCE_VERIFIER_PATTERN.test(input.verifier)
  ) {
    throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_CODE_INVALID", "The authorization code is invalid.");
  }
  let response: Response;
  try {
    response = await fetcher(`${configuration.url}/auth/v1/token?grant_type=pkce`, {
      method: "POST",
      headers: { apikey: configuration.key, "Content-Type": "application/json" },
      body: JSON.stringify({ auth_code: input.code, code_verifier: input.verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider could not be reached.");
  }
  if (!response.ok) {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider rejected the sign-in.");
  }
  let payload: unknown;
  try {
    payload = JSON.parse(await boundedText(response, 65_536));
  } catch (error) {
    if (error instanceof ContentOperatorAuthError) throw error;
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_EXCHANGE_FAILED", "The provider response was invalid.");
  }
  const user = payload && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>).user
    : null;
  const identities = user && typeof user === "object" && !Array.isArray(user)
    ? (user as Record<string, unknown>).identities
    : null;
  const identity = Array.isArray(identities)
    ? identities.find((candidate) =>
      candidate && typeof candidate === "object" && !Array.isArray(candidate) &&
      (candidate as Record<string, unknown>).provider === input.provider)
    : null;
  const subject = identity && typeof identity === "object" && !Array.isArray(identity)
    ? (identity as Record<string, unknown>).id
    : null;
  if (typeof subject !== "string") {
    throw new ContentOperatorAuthError(502, "CONTENT_OPERATOR_IDENTITY_INVALID", "The operator identity is invalid.");
  }
  return Object.freeze({
    provider: input.provider,
    subjectHash: contentOperatorSubjectHash(input.provider, subject),
  });
}

export function createContentOperatorSessionSecret() {
  const token = randomBytes(32).toString("base64url");
  return Object.freeze({ token, digest: contentOperatorSessionDigest(token) });
}

export function contentOperatorSessionDigest(token: string) {
  if (!SESSION_TOKEN_PATTERN.test(token)) {
    throw new ContentOperatorAuthError(401, "CONTENT_OPERATOR_SESSION_INVALID", "Operator authentication is required.");
  }
  return createHash("sha256")
    .update(`${CONTENT_OPERATOR_RULES_VERSION}:session:${token}`, "utf8")
    .digest("base64url");
}

export function isContentOperatorSessionDigest(value: unknown): value is string {
  return typeof value === "string" && SESSION_TOKEN_PATTERN.test(value);
}

export function isContentOperatorSubjectHash(value: unknown): value is string {
  return typeof value === "string" && SUBJECT_HASH_PATTERN.test(value);
}

export function contentOperatorAttemptCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/ops/content/oauth",
    maxAge,
  };
}

export function contentOperatorSessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
