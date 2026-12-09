import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";
import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type LayoutChangeEvent,
  StyleSheet,
  View
} from "react-native";

/**
 * A record seen up close: fine concentric grooves with the light caught on them. Grooves
 * are circles around the center, so turning the whole layer around it only moves the
 * light. That keeps the shader drawn once and the motion on the native driver.
 */
const GROOVE_SKSL = `
uniform float2 size;
uniform float pitch;
uniform float3 tint;

half4 main(float2 xy) {
  float2 d = xy - size * 0.5;
  float r = length(d);
  float theta = atan(d.y, d.x);
  float groove = 0.5 + 0.5 * sin(r * 6.2831853 / pitch);
  // Gaps between tracks, like the bands of a real record.
  float track = fract(r / (size.x * 0.11));
  float gap = smoothstep(0.0, 0.03, track) * smoothstep(1.0, 0.97, track);
  // Two opposite highlights, the way a lamp shows on vinyl.
  float facing = abs(cos(theta - 0.6));
  float spec = pow(facing, 60.0) * 0.9 + pow(facing, 8.0) * 0.25;
  float3 paper = float3(0.93, 0.9, 0.84);
  float3 light = mix(paper, tint, 0.55 + 0.45 * sin(r * 18.0 / size.x));
  float3 color = float3(0.045, 0.045, 0.05) + float3(0.02) * groove;
  color += light * spec * (0.25 + 0.55 * groove) * gap * 0.6;
  color *= 0.55 + 0.45 * smoothstep(size.x * 0.5, size.x * 0.05, r);
  return half4(half3(color), 1.0);
}
`;

const effect = Skia.RuntimeEffect.Make(GROOVE_SKSL);

/** Recorda green, in 0–1. */
const TINT = [0, 0.886, 0.663];
/** The canvas is drawn at half size and scaled up: a quarter of the memory, grooves still fine. */
const RENDER_SCALE = 2;
/** Groove pitch in canvas points (shown twice as large). */
const PITCH = 1.25;
/** One slow turn of the light, at rest. */
const IDLE_TURN_MS = 60_000;

export type GroovePoint = Readonly<{ x: number; y: number }>;

type GrooveBackgroundProps = Readonly<{
  /** Where the record's center can be, as fractions of the screen (0–1). */
  centers: readonly GroovePoint[];
  /** Which of `centers` is in use: changing it glides the record there (a camera move). */
  index?: number;
  /** 0 to 1: extra light, e.g. when the needle lands. */
  pulse?: Animated.Value;
  /** Extra turns of the light, e.g. following a spinning record (0 to 1 = `spinTurns`). */
  spin?: Animated.Value;
  spinTurns?: number;
}>;

/** Full-screen groove background. Decorative; Reduce Motion keeps it still. */
export function GrooveBackground({
  centers,
  index = 0,
  pulse,
  spin,
  spinTurns = 1
}: GrooveBackgroundProps) {
  const [size, setSize] = useState({ height: 0, width: 0 });
  const [idle] = useState(() => new Animated.Value(0));
  const [camera] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));

  // Large enough to cover the screen from any of the centers, and while it turns.
  const radius = useMemo(() => {
    let farthest = 0;
    for (const center of centers) {
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1]
      ]) {
        const dx = (center.x - x) * size.width;
        const dy = (center.y - y) * size.height;
        farthest = Math.max(farthest, Math.hypot(dx, dy));
      }
    }
    return Math.ceil(farthest);
  }, [centers, size]);

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        loop = Animated.loop(
          Animated.timing(idle, {
            duration: IDLE_TURN_MS,
            easing: Easing.linear,
            toValue: 1,
            useNativeDriver: true
          })
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [idle]);

  const first = centers[0];
  const target = centers[Math.min(index, centers.length - 1)];
  useEffect(() => {
    if (!first || !target) return;
    Animated.spring(camera, {
      damping: 18,
      mass: 1,
      stiffness: 90,
      toValue: {
        x: (target.x - first.x) * size.width,
        y: (target.y - first.y) * size.height
      },
      useNativeDriver: true
    }).start();
  }, [camera, first, size, target]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setSize((current) =>
      current.width === width && current.height === height ? current : { height, width }
    );
  };

  const box = (radius * 2) / RENDER_SCALE;
  const ready = effect && first && radius > 0;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      pointerEvents="none"
      style={styles.fill}
      testID="groove-background"
    >
      {ready ? (
        <Animated.View
          style={[
            styles.record,
            {
              height: box,
              left: first.x * size.width - box / 2,
              opacity: pulse
                ? pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] })
                : 0.75,
              top: first.y * size.height - box / 2,
              transform: [
                { translateX: camera.x },
                { translateY: camera.y },
                {
                  rotate: idle.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] })
                }
              ],
              width: box
            }
          ]}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  {
                    rotate: spin
                      ? spin.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["0deg", `${spinTurns * 360}deg`]
                        })
                      : "0deg"
                  },
                  { scale: RENDER_SCALE }
                ]
              }
            ]}
          >
            <Canvas style={StyleSheet.absoluteFill}>
              <Fill>
                <Shader source={effect} uniforms={{ pitch: PITCH, size: [box, box], tint: TINT }} />
              </Fill>
            </Canvas>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    backgroundColor: "#0B0B0C",
    bottom: 0,
    left: 0,
    overflow: "hidden",
    position: "absolute",
    right: 0,
    top: 0
  },
  record: {
    position: "absolute"
  }
});
