import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { Image, StyleSheet } from "react-native";

export type CapturedShot = Readonly<{ type: "photo" | "video"; uri: string }>;

type CapturedMediaProps = Readonly<{
  /** The video plays (with sound) only while the camera is on screen and the app in front. */
  active: boolean;
  shot: CapturedShot;
}>;

/** The shot just taken or picked, shown in the camera frame with the same cover fit. */
export function CapturedMedia({ active, shot }: CapturedMediaProps) {
  if (shot.type === "video") {
    return <CapturedVideo active={active} uri={shot.uri} />;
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

function CapturedVideo({ active, uri }: Readonly<{ active: boolean; uri: string }>) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
  });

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
