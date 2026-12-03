import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, ScreenHeader } from "@/components/ui";
import { fontFamily } from "@/theme";

type SignUpScaffoldProps = Readonly<{
  backLabel: string;
  children?: ReactNode;
  description?: string;
  footer: ReactNode;
  headerTitle: string;
  onBack: () => void;
  step?: string;
  testID: string;
  title?: string;
}>;

/** Shared frame of the sign-up screens: header, step, title, content and a footer above the keyboard. */
export function SignUpScaffold({
  backLabel,
  children,
  description,
  footer,
  headerTitle,
  onBack,
  step,
  testID,
  title
}: SignUpScaffoldProps) {
  return (
    <View style={styles.screen} testID={testID}>
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        <ScreenHeader backLabel={backLabel} onBack={onBack} title={headerTitle} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.safe}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step ? <AppText style={styles.step}>{step}</AppText> : null}
            {title ? (
              <AppText accessibilityRole="header" style={styles.title}>
                {title}
              </AppText>
            ) : null}
            {description ? <AppText style={styles.description}>{description}</AppText> : null}
            {children}
          </ScrollView>
          <View style={styles.footer}>{footer}</View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export const signUpStyles = StyleSheet.create({
  error: {
    color: "#E45D51",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12.5,
    marginTop: 6
  },
  field: {
    marginTop: 18
  },
  help: {
    color: "#7F7F7F",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12.5,
    marginTop: 6
  },
  input: {
    backgroundColor: "#292929",
    borderColor: "#545454",
    borderRadius: 12,
    borderWidth: 1,
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.regular,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12
  },
  inputError: {
    borderColor: "#E45D51"
  },
  label: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.regular,
    fontSize: 13,
    marginBottom: 6
  },
  ok: {
    color: "#00E2A9"
  }
});

const styles = StyleSheet.create({
  content: {
    paddingBottom: 24,
    paddingHorizontal: 24,
    paddingTop: 8
  },
  description: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8
  },
  footer: {
    gap: 10,
    paddingBottom: 8,
    paddingHorizontal: 24,
    paddingTop: 8
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: "#151515",
    flex: 1
  },
  step: {
    color: "#00E2A9",
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 12,
    marginBottom: 6
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 27
  }
});
