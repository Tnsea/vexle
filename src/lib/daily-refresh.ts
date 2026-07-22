const DAILY_REFRESH_SETTLE_MS = 250;

type DailyPageEventSource = Pick<EventTarget, "addEventListener" | "removeEventListener">;
type DailyVisibilityEventSource = DailyPageEventSource & {
  readonly visibilityState: DocumentVisibilityState;
};

export interface DailyRefreshWindow {
  serverNow: string;
  endsAt: string;
}

export function dailyRefreshDelay(window: DailyRefreshWindow) {
  const serverNow = Date.parse(window.serverNow);
  const resetAt = Date.parse(window.endsAt);
  if (!Number.isFinite(serverNow) || !Number.isFinite(resetAt)) return null;
  return Math.max(0, resetAt - serverNow + DAILY_REFRESH_SETTLE_MS);
}

export function subscribeToDailyRefreshEvents(
  page: DailyPageEventSource,
  visibility: DailyVisibilityEventSource,
  refresh: () => void,
) {
  const refreshOnPageShow = () => refresh();
  const refreshOnFocus = () => refresh();
  const refreshWhenVisible = () => {
    if (visibility.visibilityState === "visible") refresh();
  };

  page.addEventListener("pageshow", refreshOnPageShow);
  page.addEventListener("focus", refreshOnFocus);
  visibility.addEventListener("visibilitychange", refreshWhenVisible);

  return () => {
    page.removeEventListener("pageshow", refreshOnPageShow);
    page.removeEventListener("focus", refreshOnFocus);
    visibility.removeEventListener("visibilitychange", refreshWhenVisible);
  };
}
