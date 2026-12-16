import type { TemplateItem } from "@/features/trends/components/TrendTemplate";
import type {
  CreateTrendResponsePayload,
  TrendKind,
  TrendLayout,
  TrendTheme
} from "@/features/trends/types";

/** The first trend card someone made before having an account, waiting to be posted. */
export type FirstTrendDraft = Readonly<{
  payload: CreateTrendResponsePayload;
  preview: Readonly<{
    itemCount: number;
    itemType: TrendKind;
    items: TemplateItem[];
    layout: TrendLayout;
    showNames?: boolean;
    theme: TrendTheme;
    title: string;
  }>;
  trendId: string;
}>;

let draft: FirstTrendDraft | null = null;

/**
 * Kept outside React Query and the private-state reset on purpose: signing up clears every
 * private cache (saveSession), and the card has to survive that to be posted right after.
 * It lives for the app session only; nothing about a visitor is stored on the device.
 */
export const firstTrendDraft = {
  clear: () => {
    draft = null;
  },
  get: () => draft,
  set: (next: FirstTrendDraft) => {
    draft = next;
  }
};
