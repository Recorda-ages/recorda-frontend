import type { PublishRecordaDraft } from "@/features/recorda-publish";

import type { RecordaDraft, RecordaDraftMedia } from "../types";

export function toPublishRecordaDraft(draft: RecordaDraft): PublishRecordaDraft | null {
  if (!draft.media || !draft.song) return null;

  const mediaType = draft.media.type === "video" ? "VIDEO" : "PHOTO";

  return {
    description: draft.description || undefined,
    mentionedUserIds: draft.mentions?.length ? draft.mentions.map(({ id }) => id) : undefined,
    ...(draft.themeId ? { themeId: draft.themeId } : {}),
    media: {
      fileName: getMediaFileName(draft.media, mediaType),
      mimeType: mediaType === "VIDEO" ? "video/mp4" : "image/jpeg",
      type: mediaType,
      uri: draft.media.uri
    },
    song: {
      artistName: draft.song.artistName,
      coverUrl: draft.song.coverUrl,
      deezerTrackId: draft.song.deezerTrackId,
      previewUrl: draft.song.previewUrl ?? undefined,
      title: draft.song.title
    }
  };
}

function getMediaFileName(
  media: RecordaDraftMedia,
  mediaType: PublishRecordaDraft["media"]["type"]
) {
  const fallback = mediaType === "VIDEO" ? "recorda.mp4" : "recorda.jpg";
  const pathWithoutQuery = media.uri.split("?")[0];
  const fileName = pathWithoutQuery.split("/").filter(Boolean).pop();

  return fileName && fileName.includes(".") ? fileName : fallback;
}
