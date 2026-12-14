import type { FirstTrendDraft } from "@/features/get-started/state/firstTrendDraft";

export const DRAFT: FirstTrendDraft = {
  payload: {
    items: [{ deezer_id: "1", item_type: "ALBUM" as const }],
    layout: "HERO" as const,
    theme: "DARK" as const
  },
  preview: {
    itemCount: 1,
    itemType: "ALBUM" as const,
    items: [
      { imageUrl: null, itemType: "ALBUM" as const, subtitle: "Daft Punk", title: "Discovery" }
    ],
    layout: "HERO" as const,
    theme: "DARK" as const,
    title: "Um álbum perfeito"
  },
  trendId: "trend-1"
};
