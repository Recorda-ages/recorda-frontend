import { useEffect, useRef } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { secureStorage } from "@/services/storage";

import { useCurrentTrend } from "./useTrendQueries";

const seenKey = (userId: string) => `weekly_trend_seen_${userId}`;

/** Records that this user already met this week's trend (e.g. answered it while signing up). */
export async function markWeeklyTrendSeen(userId: string, trendId: string) {
  try {
    await secureStorage.setItem(seenKey(userId), trendId);
  } catch {
    // Not remembering only means the reveal may show once more.
  }
}

/**
 * Shows the trend of the week once per user and per trend: on the first visit to the Feed
 * after a new trend comes out (first app access included). The trend is the same for
 * everyone; nothing is drawn on the device. With trends off on the server, does nothing.
 */
export function useWeeklyTrendGate(currentRoute: string | undefined, open: () => void) {
  const userId = useCurrentUser()?.user_id;
  const onFeed = currentRoute === "Feed";
  const { data: trend } = useCurrentTrend(onFeed && Boolean(userId));
  const checking = useRef<string | null>(null);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!onFeed || !userId || !trend) return;
    const marker = `${userId}:${trend.trend_id}`;
    if (checking.current === marker) return;
    checking.current = marker;
    void (async () => {
      try {
        const seen = await secureStorage.getItem(seenKey(userId));
        if (seen === trend.trend_id) return;
        await secureStorage.setItem(seenKey(userId), trend.trend_id);
        openRef.current();
      } catch {
        // Storage failing only means the reveal isn't shown; the Feed still works.
      }
    })();
  }, [onFeed, trend, userId]);
}
