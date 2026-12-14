import { type ComponentRef, type RefObject, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, type View } from "react-native";
import { captureRef } from "react-native-view-shot";

import { useToast } from "@/components/ui";
import {
  saveCardToGallery,
  shareCardGeneric,
  shareCardToInstagramStories
} from "@/features/share/services/cardExport";

export type TrendCardExportAction = "save" | "share" | "stories";

/** Full HD portrait (9:16), the size Instagram Stories expects. */
const CAPTURE_OPTIONS = {
  format: "png",
  height: 1920,
  quality: 1,
  result: Platform.OS === "web" ? "data-uri" : "tmpfile",
  width: 1080
} as const;

function isCancelled(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel|abort|dismiss/i.test(message);
}

/**
 * Exports a trend card (drawn full size, off screen) as a PNG: Instagram Stories (or the
 * system share sheet when Instagram is not there), the system share sheet or the photo
 * gallery. No account needed. Cancelling the share sheet says nothing.
 */
export function useTrendCardExport(cardRef: RefObject<ComponentRef<typeof View> | null>) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [pending, setPending] = useState<TrendCardExportAction | null>(null);
  const busy = useRef(false);

  const exportCard = useCallback(
    async (action: TrendCardExportAction) => {
      if (busy.current) return;
      busy.current = true;
      setPending(action);
      try {
        if (!cardRef.current) throw new Error("The trend card is not mounted.");
        const uri = await captureRef(cardRef, CAPTURE_OPTIONS);
        if (action === "stories") {
          await shareCardToInstagramStories(uri);
          return;
        }
        if (action === "share") {
          await shareCardGeneric(uri);
          return;
        }
        const result = await saveCardToGallery(uri);
        showToast(result === "saved" ? t("trendExport.saved") : t("trendExport.permissionDenied"));
      } catch (error) {
        if (!isCancelled(error)) showToast(t("trendExport.error"));
      } finally {
        busy.current = false;
        setPending(null);
      }
    },
    [cardRef, showToast, t]
  );

  return { exportCard, pending };
}
