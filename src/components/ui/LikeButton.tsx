import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AnimatedHeart } from "./AnimatedHeart";
import { AppText } from "./Text";
import { colors, fontFamily } from "@/theme";

type LikeButtonProps = {
  accessibilityLabel: string;
  count: number;
  initialLiked?: boolean;
  onChange?: (state: { count: number; liked: boolean }) => void;
  onToggle: (liked: boolean) => Promise<void> | void;
  showCount?: boolean;
  testID?: string;
  /** "feed": the Feed's compact action row (smaller, muted heart and a small count). */
  variant?: "default" | "feed";
};

const FEED_IDLE_COLOR = "#C1D7CB";
/** The Feed's like and comment icons share this size. */
export const FEED_ICON_SIZE = 30;

export function LikeButton({
  accessibilityLabel,
  count,
  initialLiked = false,
  onChange,
  onToggle,
  showCount = true,
  testID,
  variant = "default"
}: Readonly<LikeButtonProps>) {
  const isFeed = variant === "feed";
  const [prevInitialLiked, setPrevInitialLiked] = useState(initialLiked);
  const [prevCount, setPrevCount] = useState(count);
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(count);
  const [isPending, setIsPending] = useState(false);
  const pendingRef = useRef(false);

  if (initialLiked !== prevInitialLiked) {
    setPrevInitialLiked(initialLiked);
    setLiked(initialLiked);
  }

  if (count !== prevCount) {
    setPrevCount(count);
    setLikeCount(count);
  }

  async function handlePress() {
    if (pendingRef.current) return;

    const nextLiked = !liked;
    const previousLiked = liked;
    const previousCount = likeCount;

    pendingRef.current = true;
    setIsPending(true);
    setLiked(nextLiked);
    setLikeCount(previousCount + (nextLiked ? 1 : -1));
    onChange?.({ count: previousCount + (nextLiked ? 1 : -1), liked: nextLiked });

    try {
      await onToggle?.(nextLiked);
    } catch {
      setLiked(previousLiked);
      setLikeCount(previousCount);
      onChange?.({ count: previousCount, liked: previousLiked });
    } finally {
      pendingRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <View style={[styles.container, isFeed && styles.feedContainer]}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ selected: liked }}
        disabled={isPending}
        hitSlop={8}
        onPress={(event) => {
          event?.stopPropagation?.();
          void handlePress();
        }}
        style={styles.button}
        testID={testID}
      >
        <AnimatedHeart
          color={isFeed && !liked ? FEED_IDLE_COLOR : colors.primary[500]}
          liked={liked}
          size={isFeed ? FEED_ICON_SIZE : 26}
        />
      </Pressable>
      {showCount ? (
        <AppText style={isFeed ? styles.feedCount : undefined}>{likeCount}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    marginLeft: 0
  },
  container: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4
  },
  feedContainer: {
    gap: 6,
    minHeight: 44
  },
  feedCount: {
    color: FEED_IDLE_COLOR,
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 16
  }
});
