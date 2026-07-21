import { utcDateKey } from "@/lib/flag-catalog";
import { getDatabase } from "@/server/db";
import type { DailyRecallHandoff } from "@/types/api";

function nextDailyAt(dateKey: string) {
  return new Date(Date.parse(`${dateKey}T00:00:00.000Z`) + 86_400_000).toISOString();
}

/**
 * Returns the private Daily Draw → Daily Recall projection without repairing a run
 * or invoking any Growth, Pack, collection, sharing, or ranking write path.
 */
export async function readDailyRecallHandoff(
  sessionId: string,
  now = new Date(),
  knownDailyDrawCompleted?: boolean,
): Promise<DailyRecallHandoff> {
  const dateKey = utcDateKey(now);
  const database = getDatabase();
  const [dailyDraw, run] = await Promise.all([
    knownDailyDrawCompleted === undefined
      ? database.findDailyResult(sessionId, dateKey)
      : Promise.resolve(knownDailyDrawCompleted ? true : undefined),
    database.findDailyRecallRun(sessionId, dateKey),
  ]);

  const status = !dailyDraw
    ? "locked"
    : run?.status === "completed"
      ? "completed"
      : run?.status === "active"
        ? "active"
        : "available";

  return {
    dateKey,
    status,
    nextDailyAt: nextDailyAt(dateKey),
  };
}
