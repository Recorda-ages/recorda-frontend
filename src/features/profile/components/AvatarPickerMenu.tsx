import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Alert, Linking } from "react-native";

import { AnchoredMenu, type AnchoredMenuItem, type MenuAnchor } from "@/components/ui";

const AVATAR_SIZE = 512;
const AVATAR_QUALITY = 0.8;

type AvatarPickerMenuProps = {
  anchor: React.ReactElement;
  /** The avatar the menu grows out of. */
  anchorRect?: MenuAnchor | null;
  hasAvatar: boolean;
  onDismiss: () => void;
  /** Adds an "Editar capa" option; the cover is edited from here, not from a button on it. */
  onEditCover?: () => void;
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
 * Menu opened when the user taps the avatar edit button (US28), growing out of the avatar.
 * Also leads to the cover editor, which has no button of its own on the cover.
 * Captures or selects a square image, compresses to 512×512 JPEG.
 * Handles permission denial with an openSettings shortcut.
 */
export function AvatarPickerMenu({
  anchor,
  anchorRect,
  hasAvatar,
  onDismiss,
  onEditCover,
  onPick,
  onRemove,
  visible
}: Readonly<AvatarPickerMenuProps>) {
  const { t } = useTranslation();

  function showPermissionDenied(titleKey: string, messageKey: string) {
    Alert.alert(t(titleKey), t(messageKey), [
      { style: "cancel", text: t("profile.avatarPermissionCancel") },
      { onPress: () => void Linking.openSettings(), text: t("profile.avatarPermissionSettings") }
    ]);
  }

  // The menu closes itself before running an item.
  async function takePhoto() {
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

  const photoItems: AnchoredMenuItem[] = [
    {
      icon: "camera-outline",
      label: t("profile.avatarMenuCamera"),
      onPress: () => void takePhoto(),
      testID: "avatar-menu-camera"
    },
    {
      icon: "image-outline",
      label: t("profile.avatarMenuGallery"),
      onPress: () => void chooseFromGallery(),
      testID: "avatar-menu-gallery"
    }
  ];
  const sections: AnchoredMenuItem[][] = [photoItems];
  if (onEditCover) {
    sections.push([
      {
        icon: "image-edit-outline",
        label: t("profile.cover.edit"),
        onPress: onEditCover,
        testID: "avatar-menu-cover"
      }
    ]);
  }
  if (hasAvatar) {
    sections.push([
      {
        destructive: true,
        icon: "trash-can-outline",
        label: t("profile.avatarMenuRemove"),
        onPress: onRemove,
        testID: "avatar-menu-remove"
      }
    ]);
  }

  return (
    <>
      {anchor}
      <AnchoredMenu
        align="left"
        anchor={anchorRect ?? null}
        closeLabel={t("profile.avatarPermissionCancel")}
        header={t("profile.avatarMenuTitle")}
        onClose={onDismiss}
        sections={sections}
        testID="avatar-menu"
        visible={visible}
      />
    </>
  );
}
