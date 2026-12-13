import { useMemo, useState } from "react";
import {
  Animated,
  type GestureResponderEvent,
  Image,
  PanResponder,
  StyleSheet,
  View
} from "react-native";

import {
  clampPhotoAdjust,
  coverScale,
  NO_PHOTO_ADJUST,
  type PhotoAdjust
} from "../utils/cropToFrame";

type Size = Readonly<{ height: number; width: number }>;

type AdjustablePhotoProps = Readonly<{
  frame: Size;
  /** When a gesture ends, with the zoom and position the post should keep. */
  onAdjustEnd: (adjust: PhotoAdjust) => void;
  uri: string;
}>;

type Touches = GestureResponderEvent["nativeEvent"]["touches"];

function centroid(touches: Touches) {
  const x = touches.reduce((sum, touch) => sum + touch.pageX, 0) / touches.length;
  const y = touches.reduce((sum, touch) => sum + touch.pageY, 0) / touches.length;
  return { x, y };
}

function spread(touches: Touches) {
  if (touches.length < 2) return 0;
  return Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
}

/** Gesture state, kept outside React so moves don't re-render. */
class AdjustGesture {
  adjust: PhotoAdjust = NO_PHOTO_ADJUST;
  private start: PhotoAdjust = NO_PHOTO_ADJUST;
  private startCenter = { x: 0, y: 0 };
  private startSpread = 0;
  private fingers = 0;

  /** Restarts from where the photo is whenever a finger lands or lifts. */
  begin(touches: Touches) {
    this.start = this.adjust;
    this.startCenter = centroid(touches);
    this.startSpread = spread(touches);
    this.fingers = touches.length;
  }

  move(touches: Touches, image: Size, frame: Size) {
    if (touches.length === 0) return this.adjust;
    if (touches.length !== this.fingers) this.begin(touches);
    const center = centroid(touches);
    const zoom = this.startSpread > 0 ? spread(touches) / this.startSpread : 1;
    this.adjust = clampPhotoAdjust(image, frame, {
      scale: this.start.scale * zoom,
      x: this.start.x + center.x - this.startCenter.x,
      y: this.start.y + center.y - this.startCenter.y
    });
    return this.adjust;
  }
}

/**
 * The photo just taken or picked, in the camera frame: pinch to zoom, drag to move. It
 * always covers the frame, and what the frame shows is what gets posted.
 */
export function AdjustablePhoto({ frame, onAdjustEnd, uri }: AdjustablePhotoProps) {
  const [image, setImage] = useState<Size | null>(null);
  const [gesture] = useState(() => new AdjustGesture());
  const [values] = useState(() => ({
    scale: new Animated.Value(1),
    x: new Animated.Value(0),
    y: new Animated.Value(0)
  }));

  const handlers = useMemo(() => {
    const apply = (adjust: PhotoAdjust) => {
      values.scale.setValue(adjust.scale);
      values.x.setValue(adjust.x);
      values.y.setValue(adjust.y);
    };
    const finish = () => onAdjustEnd(gesture.adjust);

    return PanResponder.create({
      onMoveShouldSetPanResponder: () => image !== null,
      onPanResponderGrant: (event) => gesture.begin(event.nativeEvent.touches),
      onPanResponderMove: (event) => {
        if (image) apply(gesture.move(event.nativeEvent.touches, image, frame));
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
      onPanResponderTerminationRequest: () => false,
      onStartShouldSetPanResponder: () => image !== null
    }).panHandlers;
  }, [frame, gesture, image, onAdjustEnd, values]);

  // Drawn at the cover size and centered, then zoomed and moved by the gesture.
  const base = image ? coverScale(image, frame) : 1;
  const sized = image
    ? {
        height: image.height * base,
        left: (frame.width - image.width * base) / 2,
        top: (frame.height - image.height * base) / 2,
        width: image.width * base
      }
    : StyleSheet.absoluteFill;

  return (
    <View {...handlers} style={StyleSheet.absoluteFill} testID="camera-shot-adjust">
      <Animated.View
        style={[
          styles.photo,
          sized,
          {
            transform: [{ translateX: values.x }, { translateY: values.y }, { scale: values.scale }]
          }
        ]}
      >
        <Image
          accessibilityIgnoresInvertColors
          onLoad={(event) => {
            const { height, width } = event.nativeEvent.source;
            if (width > 0 && height > 0) setImage({ height, width });
          }}
          resizeMode="cover"
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          testID="camera-shot-photo"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { position: "absolute" }
});
