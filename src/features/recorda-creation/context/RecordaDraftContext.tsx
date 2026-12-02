import { onPrivateStateReset } from "@/services/api/sessionLifecycle";
import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { FriendProfile } from "@/features/friends/types";

import type { RecordaDraft, RecordaDraftMedia, RecordaDraftSong } from "../types";

export type DraftMedia = RecordaDraftMedia;

type RecordaDraftContextValue = RecordaDraft & {
  clearMedia: () => void;
  isSongMuted: boolean;
  reset: () => void;
  setMentions: (mentions: FriendProfile[]) => void;
  setDescription: (description: string) => void;
  setMedia: (media: RecordaDraftMedia) => void;
  setSong: (song: RecordaDraftSong | null) => void;
  setSongQuery: (query: string) => void;
  /** Last music search, kept while the flow is open so reopening the sheet shows it again. */
  songQuery: string;
  toggleSongMuted: () => void;
};

const EMPTY_DRAFT: RecordaDraft = { description: "", media: null, song: null };

const RecordaDraftContext = createContext<RecordaDraftContextValue | undefined>(undefined);

export function RecordaDraftProvider({ children }: PropsWithChildren) {
  const [draft, setDraft] = useState<RecordaDraft>(EMPTY_DRAFT);
  const [isSongMuted, setIsSongMuted] = useState(false);
  const [songQuery, setSongQuery] = useState("");

  const setMedia = useCallback((media: RecordaDraftMedia) => {
    setDraft((current) =>
      current.media?.uri === media.uri && current.media.type === media.type
        ? current
        : { ...current, media }
    );
  }, []);

  const clearMedia = useCallback(() => {
    setDraft((current) => ({ ...current, media: null, song: null }));
  }, []);

  const setSong = useCallback((song: RecordaDraftSong | null) => {
    setDraft((current) => ({ ...current, song }));
  }, []);

  const setDescription = useCallback((description: string) => {
    setDraft((current) => ({ ...current, description }));
  }, []);

  const setMentions = useCallback((mentions: FriendProfile[]) => {
    setDraft((current) => ({ ...current, mentions }));
  }, []);

  const toggleSongMuted = useCallback(() => setIsSongMuted((current) => !current), []);

  const reset = useCallback(() => {
    setDraft(EMPTY_DRAFT);
    setIsSongMuted(false);
    setSongQuery("");
  }, []);

  useEffect(() => onPrivateStateReset(reset), [reset]);

  const value = useMemo<RecordaDraftContextValue>(
    () => ({
      ...draft,
      clearMedia,
      isSongMuted,
      reset,
      setDescription,
      setMedia,
      setMentions,
      setSong,
      setSongQuery,
      songQuery,
      toggleSongMuted
    }),
    [
      clearMedia,
      draft,
      isSongMuted,
      reset,
      setDescription,
      setMedia,
      setMentions,
      setSong,
      songQuery,
      toggleSongMuted
    ]
  );

  return <RecordaDraftContext.Provider value={value}>{children}</RecordaDraftContext.Provider>;
}

export function useRecordaDraft() {
  const context = useContext(RecordaDraftContext);

  if (!context) {
    throw new Error("useRecordaDraft precisa ser usado dentro de um RecordaDraftProvider");
  }

  return context;
}
