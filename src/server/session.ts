import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { ensureSession, getDatabase } from "@/server/db";

export const SESSION_COOKIE = "vexle_session";
const SESSION_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

export function attachSessionCookie<ResponseType extends NextResponse>(
  response: ResponseType,
  sessionId: string,
) {
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions());
  return response;
}

export async function getExistingRawSessionId() {
  const current = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!current || !SESSION_PATTERN.test(current)) return null;
  return current;
}

export async function getExistingSessionId() {
  const current = await getExistingRawSessionId();
  return current ? getDatabase().resolveSessionId(current) : null;
}

export interface RawSessionContext {
  sessionId: string;
  isNew: boolean;
}

export async function getOrCreateRawSessionContext(): Promise<RawSessionContext> {
  const cookieStore = await cookies();
  const current = cookieStore.get(SESSION_COOKIE)?.value;
  const sessionId = current && SESSION_PATTERN.test(current) ? current : randomUUID();
  const isNew = sessionId !== current;

  if (isNew) {
    cookieStore.set(SESSION_COOKIE, sessionId, sessionCookieOptions());
  }

  return { sessionId, isNew };
}

export async function getOrCreateRawSessionId() {
  const { sessionId, isNew } = await getOrCreateRawSessionContext();
  await ensureSession(sessionId, isNew);
  return sessionId;
}

export async function getOrCreateSessionId() {
  const { sessionId, isNew } = await getOrCreateRawSessionContext();
  if (isNew) {
    await ensureSession(sessionId, true);
    return sessionId;
  }
  const [, resolvedSessionId] = await Promise.all([
    ensureSession(sessionId),
    getDatabase().resolveSessionId(sessionId),
  ]);
  return resolvedSessionId;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
