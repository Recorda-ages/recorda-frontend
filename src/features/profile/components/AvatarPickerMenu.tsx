import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Alert, Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui";
import { colors, fontFamily, spacing, withOpacity } from "@/theme";

const AVATAR_SIZE = 512;
const AVATAR_QUALITY = 0.8;

type AvatarPickerMenuProps = {
  anchor: React.ReactElement;
  hasAvatar: boolean;
  onDismiss: () => void;
  onPick: (localUri: string) => void;
  onRemove: () => void;
  visible: boolean;
};

async function compress(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ height: AVATAR_SIZE, width: AVATAR_SIZE });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: AVATAR_QUALITY, format: SaveFormat.JPEG });
  image.release();
  context.release();
  return result.uri;
}

/**
 * Sheet opened when the user taps the avatar edit button (US28), rising from the bottom
 * like the app's other sheets.
 * Captures or selects a square image, compresses to 512×512 JPEG.
 * Handles permission denial with an openSettings shortcut.
 */
export function AvatarPickerMenu({
  anchor,
  hasAvatar,
  onDismiss,
  onPick,
  onRemove,
  visible
}: Readonly<AvatarPickerMenuProps>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  function showPermissionDenied(titleKey: string, messageKey: string) {
    Alert.alert(t(titleKey), t(messageKey), [
      { style: "cancel", text: t("profile.avatarPermissionCancel") },
      { onPress: () => void Linking.openSettings(), text: t("profile.avatarPermissionSettings") }
    ]);
  }

  async function takePhoto() {
    onDismiss();
    const current = await ImagePicker.getCameraPermissionsAsync();
    const permission = current.granted
      ? current
      : await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      showPermissionDenied(
        "profile.avatarCameraPermissionTitle",
        "profile.avatarCameraPermissionMessage"
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ["images"],
      quality: 1
    });

    if (result.canceled || !result.assets[0]) return;

    const compressedUri = await compress(result.assets[0].uri);
    onPick(compressedUri);
  }

  async function chooseFromGallery() {
    onDismiss();
    const current = await ImagePicker.getMediaLibraryPermissionsAsync();
    const permission = current.granted
      ? current
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showPermissionDenied(
        "profile.avatarGalleryPermissionTitle",
        "profile.avatarGalleryPermissionMessage"
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ["images"],
      quality: 1
    });

    if (result.canceled || !result.assets[0]) return;

    const compressedUri = await compress(result.assets[0].uri);
    onPick(compressedUri);
  }

  function handleRemove() {
    onDismiss();
    onRemove();
  }

  return (
    <>
      {anchor}
      <Modal
        animationType="slide"
        onRequestClose={onDismiss}
        statusBarTranslucent
        transparent
        visible={visible}
      >
        <View style={styles.modal}>
          <Pressable
            accessibilityLabel={t("profile.avatarPermissionCancel")}
            onPress={onDismiss}
            style={styles.backdrop}
            testID="avatar-menu-backdrop"
          />
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { paddingBottom: insets.bottom + spacing[3] }]}
            testID="avatar-menu"
          >
            <View style={styles.handle} />
            <SheetOption
              icon="camera-outline"
              label={t("profile.avatarMenuCamera")}
              onPress={() => void takePhoto()}
              testID="avatar-menu-camera"
            />
            <SheetOption
              icon="image-outline"
              label={t("profile.avatarMenuGallery")}
              onPress={() => void chooseFromGallery()}
              testID="avatar-menu-gallery"
            />
            {hasAvatar ? (
              <SheetOption
                destructive
                icon="trash-can-outline"
                label={t("profile.avatarMenuRemove")}
                onPress={handleRemove}
                testID="avatar-menu-remove"
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

type SheetOptionProps = Readonly<{
  destructive?: boolean;
  icon: string;
  label: string;
  onPress: () => void;
  testID: string;
}>;

function SheetOption({ destructive = false, icon, label, onPress, testID }: SheetOptionProps) {
  const color = destructive ? colors.error[300] : colors.neutrals[100];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
      testID={testID}
    >
      <Icon color={color} size={22} source={icon} />
      <AppText style={[styles.optionLabel, { color }]}>{label}</AppText>
    </Pressable>
  );
}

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
  optionLabel: { fontFamily: fontFamily.primary.semiBold, fontSize: 16 },
  optionPressed: { backgroundColor: withOpacity(colors.neutrals[100], 0.08) },
  // Same surface as the music tastes sheet.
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
