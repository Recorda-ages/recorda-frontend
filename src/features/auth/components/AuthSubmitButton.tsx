import type { PressableProps } from "react-native";
import { StyleSheet } from "react-native";

import { Button } from "@/components/ui";
import { spacing } from "@/theme";

type AuthSubmitButtonProps = {
  disabled: boolean;
  label: string;
  loading: boolean;
  onPress: PressableProps["onPress"];
  testID?: string;
};

/** A form's submit: the app's primary button, full width. */
export function AuthSubmitButton({
  disabled,
  label,
  loading,
  onPress,
  testID = "submit-button"
}: AuthSubmitButtonProps) {
  return (
    <Button
      disabled={disabled}
      label={label}
      loading={loading}
      onPress={onPress}
      style={styles.button}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: spacing[2],
    width: "100%"
  }
});
