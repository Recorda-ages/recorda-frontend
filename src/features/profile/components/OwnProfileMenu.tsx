import { useTranslation } from "react-i18next";

import { AnchoredMenu, type MenuAnchor } from "@/components/ui";

type OwnProfileMenuProps = Readonly<{
  anchor: MenuAnchor | null;
  onClose: () => void;
  onEditProfile: () => void;
  onSettings: () => void;
  visible: boolean;
}>;

/** The menu of the three dots on the own profile, growing out of the button. */
export function OwnProfileMenu({
  anchor,
  onClose,
  onEditProfile,
  onSettings,
  visible
}: OwnProfileMenuProps) {
  const { t } = useTranslation();

  return (
    <AnchoredMenu
      align="right"
      anchor={anchor}
      closeLabel={t("profile.menuClose")}
      onClose={onClose}
      sections={[
        [
          {
            icon: "account-edit-outline",
            label: t("profile.menuEditProfile"),
            onPress: onEditProfile,
            testID: "profile-menu-edit"
          },
          {
            icon: "cog-outline",
            label: t("settings.title"),
            onPress: onSettings,
            testID: "profile-menu-settings"
          }
        ]
      ]}
      testID="profile-menu"
      visible={visible}
    />
  );
}
