import type { Track } from "@/features/music/services/musicService";

import type { RecordaDraftSong } from "../types";

export function toDraftSong(track: Track): RecordaDraftSong {
  return {
    artistName: track.artist,
    coverUrl: track.cover_url ?? "",
    deezerTrackId: String(track.id),
    previewUrl: track.preview_url,
    title: track.title
  };
}
