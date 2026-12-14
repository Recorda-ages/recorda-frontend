import { useVideoPlayer, type VideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { Image, StyleSheet } from "react-native";

import type { PhotoAdjust } from "../utils/cropToFrame";
import { AdjustablePhoto } from "./AdjustablePhoto";

export type CapturedShot = Readonly<{ type: "photo" | "video"; uri: string }>;

type CapturedMediaProps = Readonly<{
  /** The video plays (with sound) only while the camera is on screen and the app in front. */
  active: boolean;
  /** Lets the person zoom and move a photo inside the frame (the camera, before posting). */
  adjustable?: Readonly<{
    frame: Readonly<{ height: number; width: number }>;
    onAdjustEnd: (adjust: PhotoAdjust) => void;
  }>;
  /** Silences the video, e.g. under the song preview of the New Recorda review. */
  muted?: boolean;
  shot: CapturedShot;
}>;

/** The shot just taken or picked, shown in the camera frame with the same cover fit. */
export function CapturedMedia({ active, adjustable, muted = false, shot }: CapturedMediaProps) {
  if (shot.type === "video") {
    return <CapturedVideo active={active} muted={muted} uri={shot.uri} />;
  }

  if (adjustable) {
    return (
      <AdjustablePhoto
        frame={adjustable.frame}
        key={shot.uri}
        onAdjustEnd={adjustable.onAdjustEnd}
        uri={shot.uri}
      />
    );
  }

  return (
    <Image
      accessibilityIgnoresInvertColors
      resizeMode="cover"
      source={{ uri: shot.uri }}
      style={StyleSheet.absoluteFill}
      testID="camera-shot-photo"
    />
  );
}

function setMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

function CapturedVideo({
  active,
  muted,
  uri
}: Readonly<{ active: boolean; muted: boolean; uri: string }>) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
  });

  useEffect(() => setMuted(player, muted), [muted, player]);

  // It used to keep playing under the music picker and in the background (FIX-04).
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);

  return (
    <VideoView
      contentFit="cover"
      nativeControls={false}
      player={player}
      style={StyleSheet.absoluteFill}
      testID="camera-shot-video"
    />
  );
}
