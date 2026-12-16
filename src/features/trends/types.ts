import type { FeedAuthor, FeedItem } from "@/features/feed/types";

export type TrendItemType = "ALBUM" | "ARTIST" | "TRACK";
export type TrendKind = TrendItemType | "MIXED";
/** Card backgrounds: faded cover, white paper and neutral dark. */
export type TrendTheme = "COVER" | "PAPER" | "DARK";
export type TrendLayout = "HERO" | "LIST" | "GRID";

export type Trend = {
  item_count: number;
  item_type: TrendKind;
  prompt: string;
  scope_artist_name: string | null;
  scope_deezer_artist_id: string | null;
  title: string;
  trend_id: string;
  /** Monday of the week the trend was first released. */
  week_start: string | null;
};

export type TrendResponseItem = {
  deezer_id: string;
  image_url: string;
  item_type: TrendItemType;
  position: number;
  subtitle: string | null;
  title: string;
};

export type TrendResponse = {
  author: FeedAuthor;
  comments_count: number;
  created_at: string;
  is_liked: boolean;
  items: TrendResponseItem[];
  layout: TrendLayout;
  likes_count: number;
  response_id: string;
  /** Whether the card shows each item's name; older servers leave it out (names shown). */
  show_names?: boolean;
  theme: TrendTheme;
  trend: Trend;
  via: { response_id: string; username: string } | null;
};

export type TrendResponsePage = {
  items: TrendResponse[];
  next_cursor: string | null;
};

export type TrendDetail = Trend & {
  following_responses: TrendResponse[];
  my_response_id: string | null;
  responses_count: number;
};

export type CurrentTrend = TrendDetail & {
  /** When the next weekly trend comes out. */
  next_trend_at: string;
};

/** A released trend in the list of every trend. Any of them takes responses. */
export type TrendHistoryItem = Trend & {
  is_current: boolean;
  /** Monday of the latest week the trend ran (the queue brings old ones back). */
  last_week_start: string;
  my_response_id: string | null;
  /** Covers of the first item of the latest responses. */
  preview_images: string[];
  responses_count: number;
};

export type TrendHistory = {
  items: TrendHistoryItem[];
};

export type CreateTrendResponsePayload = {
  items: { deezer_id: string; item_type: TrendItemType }[];
  layout: TrendLayout;
  show_names?: boolean;
  theme: TrendTheme;
  via_response_id?: string;
};

export type TimelineEntry =
  | { kind: "RECORDA"; recorda: FeedItem; trend_response?: null }
  | { kind: "TREND_RESPONSE"; recorda?: null; trend_response: TrendResponse };

export type TimelinePage = {
  items: TimelineEntry[];
  next_cursor: string | null;
};

/** One pick while building a response, before it is posted. */
export type TrendPick = {
  deezerId: string;
  imageUrl: string | null;
  itemType: TrendItemType;
  subtitle: string | null;
  title: string;
};

export type Album = {
  artist: string;
  cover_url: string | null;
  id: number;
  /** Deezer's kind of release: "album", "ep", "single" or "compile". Older servers omit it. */
  record_type?: string | null;
  title: string;
};
