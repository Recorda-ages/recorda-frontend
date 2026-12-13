import { type ComponentRef, Fragment, useEffect, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fontFamily, withOpacity } from "@/theme";

import { AppText } from "./Text";

/** A view a menu can be measured against. */
export type AnchorView = ComponentRef<typeof View>;

/** Where the button that opened the menu sits on screen, as measureInWindow gives it. */
export type MenuAnchor = Readonly<{ height: number; width: number; x: number; y: number }>;

export type AnchoredMenuItem = Readonly<{
  destructive?: boolean;
  icon: string;
  label: string;
  onPress: () => void;
  testID: string;
}>;

type AnchoredMenuProps = Readonly<{
  /** Which edge of the anchor the menu lines up with. */
  align: "left" | "right";
  anchor: MenuAnchor | null;
  closeLabel: string;
  header?: string;
  onClose: () => void;
  /** Groups of items, drawn with a thicker gap between them. */
  sections: readonly (readonly AnchoredMenuItem[])[];
  testID: string;
  visible: boolean;
}>;

const MENU_WIDTH = 240;
const EDGE = 16;
const GAP = 8;
const ITEM_HEIGHT = 48;
const SECTION_GAP = 7;
const HEADER_HEIGHT = 32;

/** Measures a view for the menu; calls back with null when it can't be measured. */
export function measureAnchor(view: AnchorView | null, onMeasured: (anchor: MenuAnchor) => void) {
  view?.measureInWindow((x, y, width, height) => {
    if (width > 0 || height > 0) onMeasured({ height, width, x, y });
  });
}

/**
 * A small menu that grows out of the button that opened it, like the native iOS menus.
 * The screen behind only gets a light veil, and a tap outside closes it.
 */
export function AnchoredMenu({
  align,
  anchor,
  closeLabel,
  header,
  onClose,
  sections,
  testID,
  visible
}: AnchoredMenuProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) {
      grow.setValue(0);
      return;
    }
    Animated.spring(grow, {
      damping: 18,
      mass: 0.6,
      stiffness: 260,
      toValue: 1,
      useNativeDriver: true
    }).start();
  }, [grow, visible]);

  const itemCount = sections.reduce((total, section) => total + section.length, 0);
  const menuHeight =
    itemCount * ITEM_HEIGHT +
    Math.max(sections.length - 1, 0) * SECTION_GAP +
    (header ? HEADER_HEIGHT : 0);

  // Below the anchor; above it when there isn't room. Without a measure yet, under the top bar.
  const below = anchor ? anchor.y + anchor.height + GAP : insets.top + 64;
  const fitsBelow = below + menuHeight <= window.height - insets.bottom - EDGE;
  const top =
    anchor && !fitsBelow ? Math.max(anchor.y - GAP - menuHeight, insets.top + GAP) : below;
  const opensUp = Boolean(anchor && !fitsBelow);

  const maxLeft = window.width - MENU_WIDTH - EDGE;
  const left =
    align === "left"
      ? Math.min(anchor ? anchor.x : EDGE, maxLeft)
      : Math.min(
          Math.max((anchor ? anchor.x + anchor.width : window.width - EDGE) - MENU_WIDTH, EDGE),
          maxLeft
        );

  const choose = (item: AnchoredMenuItem) => () => {
    onClose();
    item.onPress();
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <Pressable
        accessibilityLabel={closeLabel}
        onPress={onClose}
        style={styles.veil}
        testID={`${testID}-backdrop`}
      />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.menu,
          {
            left,
            opacity: grow,
            top,
            transform: [
              { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }
            ],
            transformOrigin: `${opensUp ? "bottom" : "top"} ${align}`
          }
        ]}
        testID={testID}
      >
        <View style={styles.clip}>
          {header ? (
            <AppText accessibilityRole="header" style={styles.header}>
              {header}
            </AppText>
          ) : null}
          {sections.map((section, sectionIndex) => (
            <Fragment key={section[0]?.testID ?? sectionIndex}>
              {sectionIndex > 0 ? <View style={styles.sectionGap} /> : null}
              {section.map((item, itemIndex) => {
                const color = item.destructive ? colors.error[300] : colors.neutrals[100];
                return (
                  <Pressable
                    accessibilityRole="button"
                    key={item.testID}
                    onPress={choose(item)}
                    style={({ pressed }) => [
                      styles.item,
                      itemIndex > 0 || (sectionIndex === 0 && header) ? styles.itemDivider : null,
                      pressed ? styles.itemPressed : null
                    ]}
                    testID={item.testID}
                  >
                    <AppText numberOfLines={1} style={[styles.label, { color }]}>
                      {item.label}
                    </AppText>
                    <Icon color={color} size={20} source={item.icon} />
                  </Pressable>
                );
              })}
            </Fragment>
          ))}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // The shadow lives on the outer view; this one rounds the rows off.
  clip: { borderRadius: 16, overflow: "hidden" },
  header: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12,
    height: HEADER_HEIGHT,
    paddingHorizontal: 16,
    paddingTop: 10
  },
  item: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    height: ITEM_HEIGHT,
    justifyContent: "space-between",
    paddingHorizontal: 16
  },
  itemDivider: {
    borderTopColor: withOpacity("#FFFFFF", 0.1),
    borderTopWidth: StyleSheet.hairlineWidth
  },
  itemPressed: { backgroundColor: withOpacity("#FFFFFF", 0.08) },
  label: { flex: 1, fontFamily: fontFamily.primary.regular, fontSize: 16 },
  menu: {
    backgroundColor: "#262629",
    borderColor: withOpacity("#FFFFFF", 0.12),
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 12,
    position: "absolute",
    shadowColor: "#000000",
    shadowOffset: { height: 18, width: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 20,
    width: MENU_WIDTH
  },
  sectionGap: { backgroundColor: withOpacity("#000000", 0.28), height: SECTION_GAP },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: withOpacity("#000000", 0.18) }
});
