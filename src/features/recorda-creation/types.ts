import type { FriendProfile } from "@/features/friends/types";

export type RecordaDraftMedia = {
  type: "photo" | "video";
  uri: string;
};

export type RecordaDraftSong = {
  deezerTrackId: string;
  title: string;
  artistName: string;
  coverUrl: string;
  previewUrl: string | null;
};

export type RecordaDraft = {
  /** Friends tagged in the Recorda; kept whole so the review screen can show their @. */
  mentions?: FriendProfile[];
  media: RecordaDraftMedia | null;
  song: RecordaDraftSong | null;
  description: string;
  /** Today's theme when the Recorda answers it; null when unchecked or there is none. */
  themeId?: string | null;
};
