import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAuthImageSource } from "@/services/api";

import { dailySongService } from "../services/dailySongService";

/**
 * Plays today's clip from the start. The server cuts the file to what is unlocked, so the
 * clip ends on its own at the right second; the timer only drives the ring's progress.
 */
export function useClipPlayer(unlockedSeconds: number) {
  const player = useAudioPlayer();
  const source = useAuthImageSource(dailySongService.audioUrl(unlockedSeconds));
  const [playing, setPlaying] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    try {
      player.pause();
    } catch {
      // Released while leaving the screen.
    }
    setPlaying(false);
    setStartedAt(null);
  }, [player]);

  const play = useCallback(() => {
    if (!source) return;
    if (timer.current) clearTimeout(timer.current);
    try {
      // Loading it again starts it from the beginning, with the newly unlocked length.
      player.replace(source);
      player.play();
    } catch {
      return;
    }
    setPlaying(true);
    setStartedAt(Date.now());
    timer.current = setTimeout(stop, unlockedSeconds * 1000 + 150);
  }, [player, source, stop, unlockedSeconds]);

  // A new unlock (or leaving) ends what was playing.
  useEffect(() => stop, [stop, unlockedSeconds]);

  return { play, playing, startedAt, stop };
}
