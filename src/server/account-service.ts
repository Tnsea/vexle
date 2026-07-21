import {
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

import {
  DatabaseConflictError,
  getDatabase,
  type AccountMergePreviewRecord,
  type AccountRow,
} from "@/server/db";
import {
  accountOAuthAvailability,
  oauthReviewDigest,
  type OAuthReviewTicket,
} from "@/server/oauth-account";
import { publicProfileUrl } from "@/server/public-profile-service";
import { getPrivateActivityInbox } from "@/server/private-activity-service";
import type {
  AccountExportResponse,
  AccountDataSummary,
  AccountMergeConflicts,
  AccountMergePreviewResponse,
  AccountMergeResponse,
  AccountOAuthProvider,
  AccountStateResponse,
  CreateRecoveryAccountResponse,
  OAuthAccountConfirmResponse,
  OAuthAccountReviewMode,
  OAuthAccountReviewResponse,
  PasswordAccountResponse,
  RevokeAccountDeviceResponse,
  RecoveryAccountView,
  RotateRecoveryCodeResponse,
} from "@/types/api";

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_CODE_LENGTH = 24;
const MERGE_TOKEN_TTL_MS = 10 * 60_000;
const DEVELOPMENT_ACCOUNT_SECRET = "vexle-local-account-secret-change-before-production";
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;
const SCRYPT_COST = 32_768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 32;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;
const USERNAME_IDENTIFIER_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}_.-]{2,63}$/u;
const EMAIL_IDENTIFIER_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const AUTH_RATE_LIMITS = {
  login: {
    identifier: { windowMs: 15 * 60_000, maxAttempts: 8, blockMs: 15 * 60_000 },
    network: { windowMs: 15 * 60_000, maxAttempts: 40, blockMs: 15 * 60_000 },
  },
  register: {
    identifier: { windowMs: 60 * 60_000, maxAttempts: 5, blockMs: 60 * 60_000 },
    network: { windowMs: 60 * 60_000, maxAttempts: 20, blockMs: 60 * 60_000 },
  },
} as const;

export const ACCOUNT_MERGE_RULES_VERSION = "account-merge-v2" as const;
export const ACCOUNT_MERGE_RULES = [
  "Daily and Archive Draw or Recall conflicts keep the destination account result.",
  "Pack best scores, Stickers, Trophies, Archive days, and access grants are combined without lowering progress.",
  "Duplicate Daily Draw, Recall, and Build growth events are removed; saved reward rolls are never run again.",
  "Daily Streak and Stats are recalculated from the merged server result timeline.",
  "Weekly training goals keep the destination setting for matching views and inherit non-conflicting local settings.",
  "The local browser copy is only cleared after this one-time merge token is confirmed.",
] as const;

export class AccountServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function accountSecret() {
  const configured = process.env.VEXLE_ACCOUNT_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_ACCOUNT_SECRET;
  }
  throw new AccountServiceError(
    503,
    "ACCOUNT_SYNC_NOT_CONFIGURED",
    "Account sync is not configured on this server.",
  );
}

function secretHash(kind: "recovery" | "merge", value: string) {
  return createHmac("sha256", accountSecret())
    .update(`${kind}:account-merge-v1:${value}`)
    .digest("base64url");
}

function accountAuthRateHash(scope: string, value: string) {
  return createHmac("sha256", accountSecret())
    .update(`account-auth-rate-v1:${scope}:${value}`)
    .digest("base64url");
}

function requestNetworkIdentifier(request: Request) {
  const raw =
    request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "";
  return /^[0-9a-f:.]{3,64}$/i.test(raw) ? raw.toLowerCase() : "unavailable";
}

export async function consumePasswordAccountRateLimit(
  request: Request,
  action: "login" | "register",
  identifier: string,
  now = new Date(),
) {
  const database = getDatabase();
  const config = AUTH_RATE_LIMITS[action];
  const identifierValue = normalizeAccountIdentifier(identifier) || "invalid";
  const networkValue = requestNetworkIdentifier(request);
  const [identifierLimit, networkLimit] = await Promise.all([
    database.consumeAccountAuthRateLimit({
      scope: `${action}-identifier`,
      keyHash: accountAuthRateHash(`${action}-identifier`, identifierValue),
      now: now.getTime(),
      ...config.identifier,
    }),
    database.consumeAccountAuthRateLimit({
      scope: `${action}-network`,
      keyHash: accountAuthRateHash(`${action}-network`, networkValue),
      now: now.getTime(),
      ...config.network,
    }),
  ]);
  const retryAt = Math.max(identifierLimit.retryAt, networkLimit.retryAt);
  return {
    allowed: identifierLimit.allowed && networkLimit.allowed,
    retryAfterSeconds: identifierLimit.allowed && networkLimit.allowed
      ? 0
      : Math.max(1, Math.ceil((retryAt - now.getTime()) / 1_000)),
  };
}

export function normalizeRecoveryCode(value: string) {
  return value.toUpperCase().replace(/[^A-Z2-9]/g, "");
}

function recoveryCode() {
  const compact = Array.from({ length: RECOVERY_CODE_LENGTH }, () =>
    RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)],
  ).join("");
  return compact.match(/.{1,4}/g)?.join("-") ?? compact;
}

function recoveryHint(code: string) {
  return `••••-${normalizeRecoveryCode(code).slice(-4)}`;
}

function mergeToken() {
  return `${randomUUID().replaceAll("-", "")}${randomUUID().replaceAll("-", "")}`;
}

function mapDatabaseError(error: unknown): never {
  if (!(error instanceof DatabaseConflictError)) throw error;
  const message = error.message;
  if (/RECOVERY_CODE_INVALID/.test(message)) {
    throw new AccountServiceError(
      404,
      "RECOVERY_PROFILE_NOT_FOUND",
      "That recovery code is invalid or no longer active.",
    );
  }
  if (/PASSWORD_IDENTIFIER_EXISTS|PASSWORD_EMAIL_EXISTS|PASSWORD_USERNAME_EXISTS/.test(message)) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_IDENTIFIER_EXISTS",
      "An account already uses this username or email.",
    );
  }
  if (/PASSWORD_ACCOUNT_EXISTS/.test(message)) {
    throw new AccountServiceError(
      409,
      "PASSWORD_ACCOUNT_EXISTS",
      "This Vexle account already has password sign-in.",
    );
  }
  if (/ACCOUNT_NOT_FOUND/.test(message)) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_REQUIRED",
      "Connect a recovery profile before changing account security.",
    );
  }
  if (/ACCOUNT_DEVICE_NOT_FOUND/.test(message)) {
    throw new AccountServiceError(
      404,
      "ACCOUNT_DEVICE_NOT_FOUND",
      "That linked browser is no longer connected.",
    );
  }
  if (/PRIMARY_DEVICE_REQUIRED/.test(message)) {
    throw new AccountServiceError(
      409,
      "PRIMARY_DEVICE_REQUIRED",
      "The primary data browser cannot be revoked. Delete the profile to remove the canonical copy.",
    );
  }
  if (/ACCOUNT_ALREADY_CONNECTED/.test(message)) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_ALREADY_CONNECTED",
      "This browser is already connected to that recovery profile.",
    );
  }
  if (/ACCOUNT_LINK_CONFLICT/.test(message)) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_LINK_CONFLICT",
      "This browser is already connected to another recovery profile.",
    );
  }
  if (/OAUTH_PROVIDER_ALREADY_LINKED/.test(message)) {
    throw new AccountServiceError(
      409,
      "OAUTH_ACCOUNT_CONFLICT",
      "A different identity from this provider is already connected to the Vexle account.",
    );
  }
  if (/MERGE_TOKEN_EXPIRED|MERGE_PREVIEW_EXPIRED/.test(message)) {
    throw new AccountServiceError(
      410,
      "MERGE_PREVIEW_EXPIRED",
      "This merge preview expired. Check the recovery code again for a fresh preview.",
    );
  }
  if (/MERGE_TOKEN_INVALID/.test(message)) {
    throw new AccountServiceError(
      400,
      "MERGE_TOKEN_INVALID",
      "This merge confirmation is invalid.",
    );
  }
  if (/RECOVERY_CODE_CONFLICT/.test(message)) {
    throw new AccountServiceError(
      409,
      "RECOVERY_CODE_CONFLICT",
      "A recovery code could not be created. Try again.",
    );
  }
  throw new AccountServiceError(409, "ACCOUNT_CONFLICT", "The account request conflicted with saved data.");
}

async function accountView(account: AccountRow, rawSessionId: string): Promise<RecoveryAccountView> {
  const database = getDatabase();
  const [profile, deviceRows, oauthIdentities, passwordCredential] = await Promise.all([
    database.getRankingProfile(account.owner_session_id),
    database.listAccountDevices(rawSessionId),
    database.listAccountOAuthIdentities(rawSessionId),
    database.getAccountPasswordCredential(rawSessionId),
  ]);
  const devices = deviceRows
    .map((device) => ({
      id: device.device_key,
      linkedAt: new Date(device.linked_at).toISOString(),
      lastSeenAt: new Date(device.last_seen_at).toISOString(),
      current: device.session_id === rawSessionId,
      primary: device.primary,
      canRevoke: !device.primary,
    }))
    .sort((left, right) => Number(right.current) - Number(left.current) || right.linkedAt.localeCompare(left.linkedAt));
  const oauthProvidersAvailable = accountOAuthAvailability();
  return {
    identityMethod: passwordCredential ? "password" : "recovery",
    credential: passwordCredential
      ? {
          identifier: passwordCredential.login_identifier,
        }
      : null,
    createdAt: new Date(account.created_at).toISOString(),
    linkedDevices: devices.length,
    devices,
    recoveryCodeHint: account.recovery_code_hint,
    oauthAvailable: oauthProvidersAvailable.google || oauthProvidersAvailable.apple,
    oauthProvidersAvailable,
    connectedOAuthProviders: oauthIdentities.map((identity) => identity.provider),
    publicDisplayName: profile.display_name,
    rankingVisible: profile.ranking_visible,
    recallRankingVisible: profile.recall_ranking_visible,
  };
}

export function normalizeAccountIdentifier(value: string) {
  return value.trim().normalize("NFKC").toLowerCase();
}

function accountIdentifier(identifierValue: string) {
  const identifier = identifierValue.trim().normalize("NFKC");
  const identifierNormalized = normalizeAccountIdentifier(identifier);
  if (
    identifierNormalized.length > 254 ||
    (!USERNAME_IDENTIFIER_PATTERN.test(identifier) &&
      !EMAIL_IDENTIFIER_PATTERN.test(identifierNormalized))
  ) {
    throw new AccountServiceError(
      400,
      "ACCOUNT_IDENTIFIER_INVALID",
      "Enter a valid username or email.",
    );
  }
  return { identifier, identifierNormalized };
}

function passwordAccountInput(identifierValue: string, password: string) {
  const identifier = accountIdentifier(identifierValue);
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH ||
    !/\S/u.test(password)
  ) {
    throw new AccountServiceError(
      400,
      "ACCOUNT_PASSWORD_INVALID",
      `Use a password between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
    );
  }
  return identifier;
}

function derivePasswordKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, SCRYPT_KEY_LENGTH, {
      cost: SCRYPT_COST,
      blockSize: SCRYPT_BLOCK_SIZE,
      parallelization: SCRYPT_PARALLELIZATION,
      maxmem: SCRYPT_MAX_MEMORY,
    }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashAccountPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derivePasswordKey(password, salt);
  return [
    "scrypt-v1",
    SCRYPT_COST,
    SCRYPT_BLOCK_SIZE,
    SCRYPT_PARALLELIZATION,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

export async function verifyAccountPassword(password: string, encodedHash: string) {
  const [version, cost, blockSize, parallelization, saltValue, keyValue, extra] = encodedHash.split("$");
  if (
    extra !== undefined ||
    version !== "scrypt-v1" ||
    Number(cost) !== SCRYPT_COST ||
    Number(blockSize) !== SCRYPT_BLOCK_SIZE ||
    Number(parallelization) !== SCRYPT_PARALLELIZATION ||
    !/^[A-Za-z0-9_-]{22}$/.test(saltValue ?? "") ||
    !/^[A-Za-z0-9_-]{43}$/.test(keyValue ?? "")
  ) return false;
  const expected = Buffer.from(keyValue, "base64url");
  const actual = await derivePasswordKey(password, Buffer.from(saltValue, "base64url"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function registerPasswordAccount(
  rawSessionId: string,
  input: { identifier: string; password: string },
  now = new Date(),
): Promise<PasswordAccountResponse> {
  const normalized = passwordAccountInput(input.identifier, input.password);
  const passwordHash = await hashAccountPassword(input.password);
  const code = recoveryCode();
  try {
    await getDatabase().registerPasswordAccount({
      accountId: randomUUID(),
      sessionId: rawSessionId,
      loginIdentifier: normalized.identifier,
      loginIdentifierNormalized: normalized.identifierNormalized,
      passwordHash,
      recoveryCodeHash: secretHash("recovery", normalizeRecoveryCode(code)),
      recoveryCodeHint: recoveryHint(code),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    ...(await getAccountState(rawSessionId, now)),
    passwordAccount: { created: true, merged: false },
  };
}

async function runDummyPasswordVerification(password: string) {
  await derivePasswordKey(password, Buffer.alloc(16, 0x5a));
}

export async function loginPasswordAccount(
  rawSessionId: string,
  input: { identifier: string; password: string },
  now = new Date(),
): Promise<PasswordAccountResponse> {
  let identifierNormalized: string;
  try {
    identifierNormalized = accountIdentifier(input.identifier).identifierNormalized;
  } catch {
    await runDummyPasswordVerification(input.password);
    throw new AccountServiceError(401, "INVALID_CREDENTIALS", "The username, email, or password is incorrect.");
  }
  const database = getDatabase();
  const credential = await database.findAccountPasswordCredential(identifierNormalized);
  if (!credential) {
    await runDummyPasswordVerification(input.password);
    throw new AccountServiceError(401, "INVALID_CREDENTIALS", "The username, email, or password is incorrect.");
  }
  if (!await verifyAccountPassword(input.password, credential.password_hash)) {
    throw new AccountServiceError(401, "INVALID_CREDENTIALS", "The username, email, or password is incorrect.");
  }

  const current = await database.getAccountBySession(rawSessionId);
  if (current?.account.id === credential.account_id) {
    return {
      ...(await getAccountState(rawSessionId, now)),
      passwordAccount: { created: false, merged: false },
    };
  }
  if (current) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_LINK_CONFLICT",
      "Sign out of the current Vexle account before signing in to another one.",
    );
  }

  const token = mergeToken();
  try {
    await database.prepareAccountMergeByAccountId({
      sourceSessionId: rawSessionId,
      accountId: credential.account_id,
      mergeTokenId: randomUUID(),
      mergeTokenHash: secretHash("merge", token),
      expiresAt: now.getTime() + MERGE_TOKEN_TTL_MS,
      now: now.getTime(),
    });
    await database.commitAccountMerge({
      sourceSessionId: rawSessionId,
      mergeTokenHash: secretHash("merge", token),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    ...(await getAccountState(rawSessionId, now)),
    passwordAccount: { created: false, merged: true },
  };
}

export async function getAccountState(
  rawSessionId: string,
  now = new Date(),
): Promise<AccountStateResponse> {
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  const dataSessionId = context?.account.owner_session_id ?? rawSessionId;
  return {
    serverNow: now.toISOString(),
    oauthProvidersAvailable: accountOAuthAvailability(),
    account: context
      ? await accountView(context.account, rawSessionId)
      : null,
    data: await database.getAccountDataSummary(dataSessionId),
  };
}

export async function hasConnectedAccount(rawSessionId: string) {
  return Boolean(await getDatabase().getAccountBySession(rawSessionId));
}

export async function createRecoveryProfile(
  rawSessionId: string,
  now = new Date(),
): Promise<CreateRecoveryAccountResponse> {
  const database = getDatabase();
  if (await database.getAccountBySession(rawSessionId)) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_ALREADY_CONNECTED",
      "This browser already has a recovery profile.",
    );
  }
  const code = recoveryCode();
  let account: AccountRow;
  try {
    account = await database.createRecoveryAccount({
      accountId: randomUUID(),
      sessionId: rawSessionId,
      recoveryCodeHash: secretHash("recovery", normalizeRecoveryCode(code)),
      recoveryCodeHint: recoveryHint(code),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  const state = await getAccountState(rawSessionId, now);
  return { ...state, recoveryCode: code };
}

export async function rotateRecoveryCode(
  rawSessionId: string,
  now = new Date(),
): Promise<RotateRecoveryCodeResponse> {
  const code = recoveryCode();
  try {
    await getDatabase().rotateRecoveryCode({
      sessionId: rawSessionId,
      recoveryCodeHash: secretHash("recovery", normalizeRecoveryCode(code)),
      recoveryCodeHint: recoveryHint(code),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return { ...(await getAccountState(rawSessionId, now)), recoveryCode: code };
}

export async function revokeRecoveryDevice(
  rawSessionId: string,
  deviceId: string,
  now = new Date(),
): Promise<RevokeAccountDeviceResponse> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId)) {
    throw new AccountServiceError(400, "ACCOUNT_DEVICE_INVALID", "The linked browser identifier is invalid.");
  }
  let revoked;
  try {
    revoked = await getDatabase().revokeAccountDevice({
      sessionId: rawSessionId,
      deviceKey: deviceId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    ...(await getAccountState(rawSessionId, now)),
    revoked: { deviceId, current: revoked.current },
  };
}

export async function previewAccountMerge(
  rawSessionId: string,
  recoveryCodeValue: string,
  now = new Date(),
): Promise<AccountMergePreviewResponse> {
  const normalized = normalizeRecoveryCode(recoveryCodeValue);
  if (normalized.length !== RECOVERY_CODE_LENGTH) {
    throw new AccountServiceError(
      400,
      "RECOVERY_CODE_INVALID",
      "Enter the complete six-part recovery code.",
    );
  }
  const token = mergeToken();
  const expiresAt = new Date(now.getTime() + MERGE_TOKEN_TTL_MS);
  let preview;
  try {
    preview = await getDatabase().prepareAccountMerge({
      sourceSessionId: rawSessionId,
      recoveryCodeHash: secretHash("recovery", normalized),
      mergeTokenId: randomUUID(),
      mergeTokenHash: secretHash("merge", token),
      expiresAt: expiresAt.getTime(),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    serverNow: now.toISOString(),
    rulesVersion: ACCOUNT_MERGE_RULES_VERSION,
    mergeToken: token,
    expiresAt: expiresAt.toISOString(),
    source: preview.source,
    destination: preview.destination,
    combined: preview.combined,
    conflicts: preview.conflicts,
    rules: [...ACCOUNT_MERGE_RULES],
  };
}

export async function confirmAccountMerge(
  rawSessionId: string,
  token: string,
  now = new Date(),
): Promise<AccountMergeResponse> {
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new AccountServiceError(400, "MERGE_TOKEN_INVALID", "This merge confirmation is invalid.");
  }
  let merged;
  try {
    merged = await getDatabase().commitAccountMerge({
      sourceSessionId: rawSessionId,
      mergeTokenHash: secretHash("merge", token),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  const state = await getAccountState(rawSessionId, now);
  return {
    ...state,
    merge: {
      mergedAt: new Date(merged.merged_at).toISOString(),
      conflicts: merged.conflicts,
      deduplicated: merged.deduplicated,
    },
  };
}

function emptyAccountDataSummary(): AccountDataSummary {
  return {
    results: {
      total: 0,
      daily: 0,
      practice: 0,
      packs: 0,
      archive: 0,
      challenge: 0,
      bounty: 0,
    },
    recallRuns: 0,
    buildRuns: 0,
    packFlags: 0,
    stickers: 0,
    trophies: 0,
    eligiblePlays: 0,
    totalGrowthSteps: 0,
    archiveKeys: 0,
    pendingRewards: 0,
    accessGrants: 0,
    archiveDays: 0,
    completedArchiveDays: 0,
    trainingGoals: 0,
    bountyClaims: 0,
    bountyRewards: 0,
    bountyAccessGrants: 0,
  };
}

function emptyAccountMergeConflicts(): AccountMergeConflicts {
  return {
    dailyResults: 0,
    archiveResults: 0,
    dailyRecallRuns: 0,
    archiveRecallRuns: 0,
    dailyBuildRuns: 0,
    archiveBuildRuns: 0,
    packFlags: 0,
    accessGrants: 0,
    archiveDays: 0,
    publicProfile: 0,
    trainingGoals: 0,
    bountyClaims: 0,
    bountyRewards: 0,
    total: 0,
  };
}

function oauthReviewProjection(input: Omit<OAuthAccountReviewResponse, "serverNow" | "reviewDigest">) {
  return {
    expiresAt: input.expiresAt,
    provider: input.provider,
    providerLabel: input.providerLabel,
    mode: input.mode,
    source: input.source,
    destination: input.destination,
    combined: input.combined,
    conflicts: input.conflicts,
    rulesVersion: input.rulesVersion,
    rules: input.rules,
  };
}

function oauthReviewResponse(
  ticket: OAuthReviewTicket,
  mode: OAuthAccountReviewMode,
  data: Pick<AccountMergePreviewRecord, "source" | "destination" | "combined" | "conflicts">,
  now: Date,
): OAuthAccountReviewResponse {
  const visible = {
    expiresAt: new Date(ticket.expiresAt).toISOString(),
    provider: ticket.provider,
    providerLabel: ticket.provider === "google" ? "Google" as const : "Apple" as const,
    mode,
    source: data.source,
    destination: data.destination,
    combined: data.combined,
    conflicts: data.conflicts,
    rulesVersion: ACCOUNT_MERGE_RULES_VERSION,
    rules: [...ACCOUNT_MERGE_RULES],
  };
  return {
    serverNow: now.toISOString(),
    ...visible,
    reviewDigest: oauthReviewDigest(oauthReviewProjection(visible)),
  };
}

async function projectOAuthAccountReview(
  rawSessionId: string,
  ticket: OAuthReviewTicket,
  now: Date,
) {
  const database = getDatabase();
  const [identity, currentContext] = await Promise.all([
    database.findAccountOAuthIdentity(ticket.provider, ticket.subjectHash),
    database.getAccountBySession(rawSessionId),
  ]);
  if (identity && !currentContext) {
    const preview = await database.previewAccountMergeByAccountId({
      sourceSessionId: rawSessionId,
      accountId: identity.account_id,
    });
    return {
      response: oauthReviewResponse(ticket, "merge", preview, now),
      identity,
      currentContext,
    };
  }
  const sourceSessionId = currentContext?.account.owner_session_id ?? rawSessionId;
  const source = await database.getAccountDataSummary(sourceSessionId);
  const data = {
    source,
    destination: emptyAccountDataSummary(),
    combined: source,
    conflicts: emptyAccountMergeConflicts(),
  };
  const providerAlreadyLinked = currentContext
    ? (await database.listAccountOAuthIdentities(rawSessionId)).some(
        (candidate) => candidate.provider === ticket.provider,
      )
    : false;
  const mode: OAuthAccountReviewMode = identity
    ? identity.account_id === currentContext?.account.id
      ? "already-linked"
      : "conflict"
    : providerAlreadyLinked
      ? "conflict"
      : currentContext
      ? "add-provider"
      : "new-account";
  return {
    response: oauthReviewResponse(ticket, mode, data, now),
    identity,
    currentContext,
  };
}

export async function getOAuthAccountReview(
  rawSessionId: string,
  ticket: OAuthReviewTicket,
  now = new Date(),
): Promise<OAuthAccountReviewResponse> {
  if (ticket.sourceSessionId !== rawSessionId || ticket.expiresAt <= now.getTime()) {
    throw new AccountServiceError(410, "OAUTH_REVIEW_EXPIRED", "This sign-in review expired. Start again.");
  }
  try {
    return (await projectOAuthAccountReview(rawSessionId, ticket, now)).response;
  } catch (error) {
    mapDatabaseError(error);
  }
}

function assertOAuthReviewDigest(received: string, expected: string) {
  if (!/^sha256:[a-f0-9]{64}$/.test(received) || received !== expected) {
    throw new AccountServiceError(
      409,
      "OAUTH_REVIEW_CHANGED",
      "Your account data changed after this review. Refresh the review before confirming.",
    );
  }
}

export async function confirmOAuthAccountReview(
  rawSessionId: string,
  ticket: OAuthReviewTicket,
  reviewDigest: string,
  now = new Date(),
): Promise<OAuthAccountConfirmResponse> {
  if (ticket.sourceSessionId !== rawSessionId || ticket.expiresAt <= now.getTime()) {
    throw new AccountServiceError(410, "OAUTH_REVIEW_EXPIRED", "This sign-in review expired. Start again.");
  }
  const database = getDatabase();
  let projected;
  try {
    projected = await projectOAuthAccountReview(rawSessionId, ticket, now);
  } catch (error) {
    mapDatabaseError(error);
  }
  if (projected.response.mode === "conflict") {
    throw new AccountServiceError(
      409,
      "OAUTH_ACCOUNT_CONFLICT",
      "This browser and provider are connected to different Vexle accounts. No data was changed.",
    );
  }

  if (projected.response.mode === "merge") {
    if (!projected.identity) {
      throw new AccountServiceError(409, "OAUTH_REVIEW_CHANGED", "This sign-in review changed. Refresh it.");
    }
    const token = mergeToken();
    let prepared: AccountMergePreviewRecord;
    try {
      prepared = await database.prepareAccountMergeByAccountId({
        sourceSessionId: rawSessionId,
        accountId: projected.identity.account_id,
        mergeTokenId: randomUUID(),
        mergeTokenHash: secretHash("merge", token),
        expiresAt: ticket.expiresAt,
        now: now.getTime(),
      });
    } catch (error) {
      mapDatabaseError(error);
    }
    const freshReview = oauthReviewResponse(ticket, "merge", prepared, now);
    assertOAuthReviewDigest(reviewDigest, freshReview.reviewDigest);
    try {
      await database.commitAccountMerge({
        sourceSessionId: rawSessionId,
        mergeTokenHash: secretHash("merge", token),
        now: now.getTime(),
      });
    } catch (error) {
      mapDatabaseError(error);
    }
    return {
      ...(await getAccountState(rawSessionId, now)),
      oauth: { provider: ticket.provider, mode: "merge", merged: true },
    };
  }

  assertOAuthReviewDigest(reviewDigest, projected.response.reviewDigest);
  if (projected.response.mode === "already-linked") {
    return {
      ...(await getAccountState(rawSessionId, now)),
      oauth: { provider: ticket.provider, mode: "already-linked", merged: false },
    };
  }

  const code = recoveryCode();
  let linked;
  try {
    linked = await database.linkAccountOAuthIdentity({
      provider: ticket.provider,
      subjectHash: ticket.subjectHash,
      sessionId: rawSessionId,
      accountId: randomUUID(),
      recoveryCodeHash: secretHash("recovery", normalizeRecoveryCode(code)),
      recoveryCodeHint: recoveryHint(code),
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError && /OAUTH_IDENTITY_EXISTS/.test(error.message)) {
      throw new AccountServiceError(
        409,
        "OAUTH_REVIEW_CHANGED",
        "This provider was linked in another request. Refresh the account review.",
      );
    }
    mapDatabaseError(error);
  }
  return {
    ...(await getAccountState(rawSessionId, now)),
    oauth: {
      provider: ticket.provider,
      mode: linked.createdAccount ? "new-account" : "add-provider",
      merged: false,
    },
  };
}

export async function signOutOAuthAccountBrowser(
  rawSessionId: string,
  now = new Date(),
) {
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) return { signedOut: true as const, revoked: false };
  const current = (await database.listAccountDevices(rawSessionId)).find(
    (device) => device.session_id === rawSessionId,
  );
  if (!current || current.primary) return { signedOut: true as const, revoked: false };
  try {
    await database.revokeAccountDevice({
      sessionId: rawSessionId,
      deviceKey: current.device_key,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return { signedOut: true as const, revoked: true };
}

export async function exportRecoveryAccount(
  rawSessionId: string,
  now = new Date(),
): Promise<AccountExportResponse> {
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) {
    throw new AccountServiceError(
      409,
      "ACCOUNT_REQUIRED",
      "Create or connect a recovery profile before exporting account data.",
    );
  }
  const exported = await database.exportAccountData(context.account.owner_session_id);
  const [equippedSticker, rankingProfile, profilePublication, privateActivity] = await Promise.all([
    database.getEquippedSticker(context.account.owner_session_id),
    database.getRankingProfile(context.account.owner_session_id),
    database.getPublicProfileByOwner(context.account.owner_session_id),
    getPrivateActivityInbox(rawSessionId, now),
  ]);
  return {
    version: "account-export-v2",
    exportedAt: now.toISOString(),
    account: await accountView(context.account, rawSessionId),
    summary: exported.summary,
    data: {
      ...exported.data,
      publicProfile: {
        displayName: rankingProfile.display_name,
        rankingVisible: rankingProfile.ranking_visible,
        recallRankingVisible: rankingProfile.recall_ranking_visible,
      },
      profilePublication: profilePublication
        ? {
            publicKey: profilePublication.profile.public_key,
            publicUrl: publicProfileUrl(profilePublication.profile.public_key),
            enabled: profilePublication.profile.enabled,
            revision: profilePublication.profile.revision,
            createdAt: new Date(profilePublication.profile.created_at).toISOString(),
            publishedAt: profilePublication.profile.published_at === null
              ? null
              : new Date(profilePublication.profile.published_at).toISOString(),
            updatedAt: new Date(profilePublication.profile.updated_at).toISOString(),
          }
        : null,
      privateActivity: privateActivity.events.map((event) => ({
        category: event.category,
        kind: event.kind,
        title: event.title,
        occurredAt: event.occurredAt,
        readAt: event.readAt,
      })),
      equippedSticker: equippedSticker
        ? { packKey: equippedSticker.pack_key, flagCode: equippedSticker.flag_code }
        : null,
    },
  };
}

export async function deleteRecoveryAccount(rawSessionId: string) {
  try {
    return await getDatabase().deleteAccountData(rawSessionId);
  } catch (error) {
    mapDatabaseError(error);
  }
}
