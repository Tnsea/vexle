import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { GameMode } from "@/types/api";

export interface ResultRow {
  id: number;
  session_id: string;
  puzzle_id: string;
  date_key: string | null;
  mode: GameMode;
  flag_code: string;
  score: number;
  algorithm_version: string;
  drawing_png_base64: string;
  created_at: number;
}

export interface StatsRow {
  date_key: string | null;
  score: number;
  mode: GameMode;
}

export type ResultInsert = Omit<ResultRow, "id">;

export interface VexleDatabase {
  ensureSession(sessionId: string, now: number): Promise<void>;
  listResultsForSession(sessionId: string): Promise<StatsRow[]>;
  findDailyResult(sessionId: string, dateKey: string): Promise<ResultRow | undefined>;
  countRecentResults(sessionId: string, since: number): Promise<number>;
  insertResult(result: ResultInsert): Promise<ResultRow>;
  deleteSessionData(sessionId: string): Promise<number>;
  healthCheck(): Promise<void>;
}

declare global {
  var vexleDatabase: VexleDatabase | undefined;
  var vexleDatabaseMode: string | undefined;
}

function requiredSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  return { url, key };
}

function assertNoError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function normalizeResult(row: Record<string, unknown>): ResultRow {
  return {
    id: Number(row.id),
    session_id: String(row.session_id),
    puzzle_id: String(row.puzzle_id),
    date_key: row.date_key === null ? null : String(row.date_key),
    mode: row.mode as GameMode,
    flag_code: String(row.flag_code),
    score: Number(row.score),
    algorithm_version: String(row.algorithm_version),
    drawing_png_base64: String(row.drawing_png_base64),
    created_at: Number(row.created_at),
  };
}

class SupabaseDatabase implements VexleDatabase {
  constructor(private readonly client: SupabaseClient) {}

  async ensureSession(sessionId: string, now: number) {
    const inserted = await this.client.from("anonymous_sessions").upsert(
      { id: sessionId, created_at: now, last_seen_at: now },
      { onConflict: "id", ignoreDuplicates: true },
    );
    assertNoError(inserted.error);

    const updated = await this.client
      .from("anonymous_sessions")
      .update({ last_seen_at: now })
      .eq("id", sessionId);
    assertNoError(updated.error);
  }

  async listResultsForSession(sessionId: string) {
    const response = await this.client
      .from("results")
      .select("date_key, score, mode")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => ({
      date_key: row.date_key === null ? null : String(row.date_key),
      score: Number(row.score),
      mode: row.mode as GameMode,
    }));
  }

  async findDailyResult(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "daily")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeResult(response.data) : undefined;
  }

  async countRecentResults(sessionId: string, since: number) {
    const response = await this.client
      .from("results")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId)
      .gte("created_at", since);
    assertNoError(response.error);
    return response.count ?? 0;
  }

  async insertResult(result: ResultInsert) {
    const response = await this.client.from("results").insert(result).select("*").single();
    assertNoError(response.error);
    return normalizeResult(response.data as Record<string, unknown>);
  }

  async deleteSessionData(sessionId: string) {
    const deletedResults = await this.client
      .from("results")
      .delete({ count: "exact" })
      .eq("session_id", sessionId);
    assertNoError(deletedResults.error);

    const deletedSession = await this.client.from("anonymous_sessions").delete().eq("id", sessionId);
    assertNoError(deletedSession.error);
    return deletedResults.count ?? 0;
  }

  async healthCheck() {
    const response = await this.client.from("anonymous_sessions").select("id", { head: true, count: "exact" });
    assertNoError(response.error);
  }
}

class MemoryDatabase implements VexleDatabase {
  private readonly sessions = new Map<string, { createdAt: number; lastSeenAt: number }>();
  private readonly results: ResultRow[] = [];
  private nextResultId = 1;

  async ensureSession(sessionId: string, now: number) {
    const existing = this.sessions.get(sessionId);
    this.sessions.set(sessionId, { createdAt: existing?.createdAt ?? now, lastSeenAt: now });
  }

  async listResultsForSession(sessionId: string) {
    return this.results
      .filter((row) => row.session_id === sessionId)
      .sort((left, right) => right.created_at - left.created_at)
      .map(({ date_key, score, mode }) => ({ date_key, score, mode }));
  }

  async findDailyResult(sessionId: string, dateKey: string) {
    return this.results.find(
      (row) => row.session_id === sessionId && row.mode === "daily" && row.date_key === dateKey,
    );
  }

  async countRecentResults(sessionId: string, since: number) {
    return this.results.filter((row) => row.session_id === sessionId && row.created_at >= since).length;
  }

  async insertResult(result: ResultInsert) {
    if (
      result.mode === "daily" &&
      this.results.some(
        (row) =>
          row.session_id === result.session_id && row.mode === "daily" && row.date_key === result.date_key,
      )
    ) {
      throw new Error("A daily result already exists for this session and date.");
    }
    const row = { ...result, id: this.nextResultId++ };
    this.results.push(row);
    return row;
  }

  async deleteSessionData(sessionId: string) {
    const matches = this.results.filter((row) => row.session_id === sessionId).length;
    for (let index = this.results.length - 1; index >= 0; index -= 1) {
      if (this.results[index]?.session_id === sessionId) this.results.splice(index, 1);
    }
    this.sessions.delete(sessionId);
    return matches;
  }

  async healthCheck() {}
}

export function getDatabase(): VexleDatabase {
  const mode = process.env.VEXLE_USE_MEMORY_DB === "1" ? "memory" : "supabase";
  if (globalThis.vexleDatabase && globalThis.vexleDatabaseMode === mode) return globalThis.vexleDatabase;

  if (mode === "memory") {
    globalThis.vexleDatabase = new MemoryDatabase();
  } else {
    const { url, key } = requiredSupabaseConfig();
    const client = createClient(url, key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    globalThis.vexleDatabase = new SupabaseDatabase(client);
  }
  globalThis.vexleDatabaseMode = mode;
  return globalThis.vexleDatabase;
}

export async function ensureSession(sessionId: string) {
  await getDatabase().ensureSession(sessionId, Date.now());
}

export function resetDatabaseForTests() {
  globalThis.vexleDatabase = undefined;
  globalThis.vexleDatabaseMode = undefined;
}
