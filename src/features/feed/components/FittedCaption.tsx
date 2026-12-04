import { useState } from "react";
import { type StyleProp, StyleSheet, type TextStyle, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AppText } from "@/components/ui";

type FittedCaptionProps = Readonly<{
  /** Lines that fit in the space under the media. */
  maxLines: number;
  onExpand: () => void;
  /** Written before the text in its own style, like the author's @username. */
  prefix?: string;
  prefixStyle?: StyleProp<TextStyle>;
  style: StyleProp<TextStyle>;
  testID?: string;
  text: string;
}>;

/**
 * Characters taken off the last visible line so "… mais" fits after it on the same line.
 * A little more than the suffix itself, as letters vary in width.
 */
const SUFFIX_ROOM = 10;

/**
 * A caption that takes every line the space allows and, only when the text is longer than
 * that, ends in "… mais" so it is clear there is more to read. The whole text is measured
 * once off-screen; until then it is cut by line count alone.
 */
export function FittedCaption({
  maxLines,
  onExpand,
  prefix,
  prefixStyle,
  style,
  testID,
  text
}: FittedCaptionProps) {
  const { t } = useTranslation();
  const [measured, setMeasured] = useState<{ lines: string[]; text: string } | null>(null);
  // Lines are measured with the prefix in them, as it takes room on the first line.
  const lead = prefix ? `${prefix} ` : "";
  const full = lead + text;
  const lines = measured?.text === full ? measured.lines : null;
  const overflows = lines ? lines.length > maxLines : false;
  const more = t("feed.caption.more");

  let visible = null;
  if (!lines) {
    visible = (
      <AppText
        ellipsizeMode="tail"
        numberOfLines={maxLines}
        onPress={onExpand}
        style={style}
        testID={testID}
      >
        <Prefix prefix={prefix} style={prefixStyle} />
        {text}
      </AppText>
    );
  } else if (!overflows) {
    visible = (
      <AppText onPress={onExpand} style={style} testID={testID}>
        <Prefix prefix={prefix} style={prefixStyle} />
        {text}
      </AppText>
    );
  } else {
    const kept = lines.slice(0, maxLines);
    const last = kept[kept.length - 1] ?? "";
    const cutLast = last.slice(0, Math.max(0, last.length - SUFFIX_ROOM)).trimEnd();
    const head = [...kept.slice(0, -1), cutLast].join("").slice(lead.length).trimEnd();
    visible = (
      <AppText
        accessibilityHint={t("feed.caption.expand")}
        accessibilityLabel={full}
        onPress={onExpand}
        style={style}
        testID={testID}
      >
        <Prefix prefix={prefix} style={prefixStyle} />
        {head}
        {"… "}
        <AppText style={[style, styles.more]}>{more}</AppText>
      </AppText>
    );
  }

  return (
    <View>
      {visible}
      {/* The whole text, laid out at the same width, only to know where its lines break. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={styles.measure}
      >
        <AppText
          onTextLayout={(event) =>
            setMeasured({ lines: event.nativeEvent.lines.map((line) => line.text), text: full })
          }
          style={style}
        >
          <Prefix prefix={prefix} style={prefixStyle} />
          {text}
        </AppText>
      </View>
    </View>
  );
}

/** Nested in the caption's text, so it wraps with it; the space stays outside its style. */
export function Prefix({
  prefix,
  style
}: Readonly<{ prefix?: string; style?: StyleProp<TextStyle> }>) {
  if (!prefix) return null;
  return (
    <>
      <AppText style={style}>{prefix}</AppText>{" "}
    </>
  );
}

const styles = StyleSheet.create({
  measure: {
    left: 0,
    opacity: 0,
    position: "absolute",
    right: 0,
    top: 0
  },
  more: {
    color: "#9EB6A8"
  }
});
