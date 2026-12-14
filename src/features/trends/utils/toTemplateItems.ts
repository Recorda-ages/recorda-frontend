import type { TemplateItem } from "../components/TrendTemplate";
import type { TrendPick, TrendResponseItem } from "../types";

export function toTemplateItems(items: TrendResponseItem[]): TemplateItem[] {
  return [...items]
    .sort((a, b) => a.position - b.position)
    .map((item) => ({
      imageUrl: item.image_url || null,
      itemType: item.item_type,
      subtitle: item.subtitle,
      title: item.title
    }));
}

export function picksToTemplateItems(picks: (TrendPick | null)[]): TemplateItem[] {
  return picks.map((pick) =>
    pick
      ? {
          imageUrl: pick.imageUrl,
          itemType: pick.itemType,
          subtitle: pick.subtitle,
          title: pick.title
        }
      : null
  );
}
