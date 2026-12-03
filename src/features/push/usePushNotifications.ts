import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

import { type PushData, parsePushData, registerForPushNotifications } from "./pushService";

/**
 * Push setup for the signed-in app: registers the device once per account and app run when
 * the Feed first shows, and opens the screen a tapped push points to. A push tapped with
 * the app closed waits until the Feed is up, so the splash/sign-in flow doesn't drop it.
 */
export function usePushNotifications(
  currentRoute: string | undefined,
  open: (data: PushData) => void
) {
  const userId = useCurrentUser()?.user_id;
  const onFeed = currentRoute === "Feed";
  const registeredFor = useRef<string | null>(null);
  // A tapped push waits here until the signed-in Feed is up.
  const pending = useRef<PushData | null>(null);
  const ready = useRef(false);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!onFeed || !userId || registeredFor.current === userId) return;
    registeredFor.current = userId;
    registerForPushNotifications().catch(() => {
      // Without push the app works the same; it tries again on the next run.
    });
  }, [onFeed, userId]);

  useEffect(() => {
    ready.current = onFeed && Boolean(userId);
    const data = pending.current;
    if (!ready.current || !data) return;
    pending.current = null;
    Notifications.clearLastNotificationResponse();
    openRef.current(data);
  }, [onFeed, userId]);

  useEffect(() => {
    const take = (response: Notifications.NotificationResponse | null) => {
      const data = parsePushData(response?.notification.request.content.data);
      if (!data) return;
      if (ready.current) {
        Notifications.clearLastNotificationResponse();
        openRef.current(data);
      } else {
        pending.current = data;
      }
    };
    take(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(take);
    return () => subscription.remove();
  }, []);
}
