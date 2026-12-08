import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui";
import { colors, fontFamily, spacing, withOpacity } from "@/theme";

type ProfileMenuSheetProps = Readonly<{
  onClose: () => void;
  onEditProfile: () => void;
  onSettings: () => void;
  visible: boolean;
}>;

/** O menu do topo do Perfil: editar o perfil e abrir as configurações. */
export function ProfileMenuSheet({
  onClose,
  onEditProfile,
  onSettings,
  visible
}: ProfileMenuSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const choose = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.modal}>
        <Pressable
          accessibilityLabel={t("profile.menuClose")}
          onPress={onClose}
          style={styles.backdrop}
          testID="profile-menu-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing[3] }]}
          testID="profile-menu"
        >
          <View style={styles.handle} />
          <Option
            icon="account-edit-outline"
            label={t("profile.menuEditProfile")}
            onPress={choose(onEditProfile)}
            testID="profile-menu-edit"
          />
          <Option
            icon="cog-outline"
            label={t("settings.title")}
            onPress={choose(onSettings)}
            testID="profile-menu-settings"
          />
        </View>
      </View>
    </Modal>
  );
}

function Option({
  icon,
  label,
  onPress,
  testID
}: Readonly<{ icon: string; label: string; onPress: () => void; testID: string }>) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
      testID={testID}
    >
      <Icon color={colors.neutrals[100]} size={22} source={icon} />
      <AppText style={styles.optionLabel}>{label}</AppText>
    </Pressable>
  );
}

// Same sheet as the avatar menu.
const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: withOpacity("#000000", 0.58) },
  handle: {
    alignSelf: "center",
    backgroundColor: colors.neutrals[500],
    borderRadius: 2,
    height: 4,
    marginBottom: spacing[2],
    width: 42
  },
  modal: { flex: 1, justifyContent: "flex-end" },
  option: {
    alignItems: "center",
    borderRadius: 14,
    flexDirection: "row",
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[3]
  },
  optionLabel: {
    color: colors.neutrals[100],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 16
  },
  optionPressed: { backgroundColor: withOpacity(colors.neutrals[100], 0.08) },
  sheet: {
    backgroundColor: "#101A17",
    borderColor: withOpacity(colors.primary[400], 0.2),
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3]
  }
});
