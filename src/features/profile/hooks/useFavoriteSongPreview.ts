import { type AudioPlayer, useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";

import { authApiClient, isApiUrl } from "@/services/api";

type Playing = Readonly<{ stopToken: number; url: string }>;

function loadPreview(player: AudioPlayer, url: string) {
  player.replace(url);
  player.loop = true;
}

export function useFavoriteSongPreview(previewUrl: string | null, stopToken = 0) {
  const player = useAudioPlayer();
  const [playing, setPlaying] = useState<Playing | null>(null);
  const loadedUrl = useRef<string | null>(null);
  const wantedUrl = useRef<string | null>(null);
  const isPlaying =
    previewUrl !== null && playing?.url === previewUrl && playing.stopToken === stopToken;

  useEffect(() => {
    if (isPlaying) return;
    wantedUrl.current = null;
    try {
      player.pause();
    } catch {
      return;
    }
  }, [isPlaying, player]);

  const toggle = useCallback(async () => {
    if (!previewUrl) return;
    if (isPlaying) {
      setPlaying(null);
      return;
    }
    wantedUrl.current = previewUrl;
    setPlaying({ stopToken, url: previewUrl });
    try {
      if (loadedUrl.current !== previewUrl) {
        const resolved = isApiUrl(previewUrl)
          ? (await authApiClient.get<{ preview_url: string }>(previewUrl)).preview_url
          : previewUrl;
        if (wantedUrl.current !== previewUrl) return;
        loadPreview(player, resolved);
        loadedUrl.current = previewUrl;
      }
      if (wantedUrl.current === previewUrl) player.play();
    } catch {
      setPlaying((current) => (current?.url === previewUrl ? null : current));
    }
  }, [isPlaying, player, previewUrl, stopToken]);

  const progress = usePlaybackProgress(player, isPlaying);

  return { canPlay: Boolean(previewUrl), isPlaying, progress, toggle };
}

type PlaybackStatus = Readonly<{ currentTime?: number; duration?: number }>;

/**
 * Share of the preview already played, from 0 to 1, read from the player's status updates.
 * 0 while stopped or before the player knows the duration.
 */
function usePlaybackProgress(player: AudioPlayer, active: boolean) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) return;
    const subscription = player.addListener(
      "playbackStatusUpdate",
      ({ currentTime, duration }: PlaybackStatus) => {
        if (currentTime === undefined || !duration || !Number.isFinite(duration)) return;
        setProgress(Math.min(1, Math.max(0, currentTime / duration)));
      }
    );
    return () => subscription.remove();
  }, [active, player]);

  return active ? progress : 0;
}
