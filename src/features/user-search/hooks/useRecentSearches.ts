import { useCallback, useEffect, useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { secureStorage } from "@/services/storage";

export type RecentSearch = { user_id: string; username: string };

const MAX_RECENT = 8;
const storageKey = (userId: string) => `recent_user_searches_${userId}`;

function parse(value: string | null): RecentSearch[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentSearch =>
          typeof item?.user_id === "string" && typeof item?.username === "string"
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

/**
 * Profiles this account opened from the search, newest first. Kept on the device, per
 * account; storage failing only means the list starts empty.
 */
export function useRecentSearches() {
  const userId = useCurrentUser()?.user_id;
  const [recent, setRecent] = useState<RecentSearch[]>([]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    secureStorage
      .getItem(storageKey(userId))
      .then((value) => {
        if (active) setRecent(parse(value));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId]);

  const save = useCallback(
    (next: RecentSearch[]) => {
      setRecent(next);
      if (!userId) return;
      const write = next.length
        ? secureStorage.setItem(storageKey(userId), JSON.stringify(next))
        : secureStorage.removeItem(storageKey(userId));
      write.catch(() => undefined);
    },
    [userId]
  );

  const add = useCallback(
    (item: RecentSearch) =>
      save(
        [item, ...recent.filter((entry) => entry.user_id !== item.user_id)].slice(0, MAX_RECENT)
      ),
    [recent, save]
  );

  const clear = useCallback(() => save([]), [save]);

  return { add, clear, recent };
}
