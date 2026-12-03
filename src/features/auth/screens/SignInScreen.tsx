import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, Input, useToast } from "@/components/ui";
import { GetStartedButton } from "@/features/get-started/components/GetStartedButton";
import {
  WELCOME_BACKGROUND,
  WelcomeBackdrop
} from "@/features/get-started/components/WelcomeBackdrop";
import { publishPendingFirstTrend } from "@/features/get-started/hooks/publishPendingFirstTrend";
import { ApiError } from "@/services/api/errors";
import { colors, fontFamily } from "@/theme";

import { AuthFormError } from "../components/AuthFormError";
import { AuthPasswordInput } from "../components/AuthPasswordInput";
import { useSignInMutation } from "../hooks/useSignInMutation";
import { getPostAuthDestination } from "../session";
import { signInSchema, type SignInFormValues } from "../validation/signInSchema";

type NavigationProp = NativeStackNavigationProp<RootStackParamList, "Login">;

/** The wordmark; a brand name, not copy to translate. */
const WORDMARK = "recorda.";

/** The username as typed, without a leading "@" and in lower case. */
function normalizeUsername(text: string) {
  return text.replace(/^@+/, "").toLowerCase();
}

/**
 * Sign-in in the welcome screen's look: the wall of covers, the brand and the form at the
 * bottom. No back button: people reach it from the welcome screen, from "Create account"
 * or after signing out. Only people creating an account go through the first trend.
 */
export function SignInScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp>();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { showToast } = useToast();

  const signInMutation = useSignInMutation();

  const {
    control,
    handleSubmit,
    formState: { errors, isValid }
  } = useForm<SignInFormValues>({
    defaultValues: {
      password: "",
      username: ""
    },
    mode: "onChange",
    resolver: zodResolver(signInSchema)
  });

  const submitDisabled = !isValid || signInMutation.isPending;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const response = await signInMutation.mutateAsync({
        password: values.password,
        username: values.username.trim().toLowerCase()
      });

      // A card made before signing in is posted now, as it would be after signing up.
      const posted = await publishPendingFirstTrend(response.user.user_id);
      if (posted === "posted") showToast(t("getStarted.signInPosted"));
      if (posted === "failed") showToast(t("getStarted.handle.createdCardFailed"));

      navigation.reset({
        index: 0,
        routes: [{ name: getPostAuthDestination(response.user) }]
      });
    } catch (error) {
      if (isNetworkError(error)) {
        setFormError(t("auth.signIn.networkError"));
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        setFormError(t("auth.signIn.invalidCredentials"));
        return;
      }

      setFormError(t("auth.signIn.genericError"));
    }
  });

  // From "Create account" (a card waiting to be posted), going back keeps that card.
  // From anywhere else, creating an account starts at the welcome screen.
  const createAccount = () => {
    const routes = navigation.getState?.()?.routes ?? [];
    const previous = routes.at(-2)?.name;
    if (previous === "SignUpIntro") {
      navigation.goBack();
      return;
    }
    navigation.navigate("Welcome");
  };

  return (
    <View style={styles.screen} testID="login-screen">
      <StatusBar style="light" />
      <WelcomeBackdrop shade="form" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.safe}
        >
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.content} testID="sign-in-screen">
              <AppText style={styles.wordmark}>{WORDMARK}</AppText>
              <AppText accessibilityRole="header" style={styles.title}>
                {t("auth.signIn.title")}
              </AppText>
              <AppText style={styles.subtitle}>{t("getStarted.welcome.subtitle")}</AppText>

              <View style={styles.fields}>
                <Controller
                  control={control}
                  name="username"
                  render={({ field: { onBlur, onChange, value } }) => (
                    <Input
                      accessibilityHint={errors.username?.message}
                      accessibilityLabel={t("auth.signIn.username")}
                      autoCapitalize="none"
                      autoComplete="username"
                      autoCorrect={false}
                      error={errors.username?.message}
                      leftAccessory={<AppText style={styles.at}>@</AppText>}
                      onBlur={onBlur}
                      onChangeText={(text) => onChange(normalizeUsername(text))}
                      placeholder={t("auth.signIn.usernamePlaceholder")}
                      testID="input-username"
                      textContentType="username"
                      value={value}
                      variant="dark"
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { onBlur, onChange, value } }) => (
                    <AuthPasswordInput
                      error={errors.password?.message}
                      hideLabel={t("auth.signIn.hidePassword")}
                      label={t("auth.signIn.password")}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      onToggleVisibility={() => setShowPassword((prev) => !prev)}
                      showLabel={t("auth.signIn.showPassword")}
                      textContentType="password"
                      value={value}
                      visible={showPassword}
                    />
                  )}
                />
              </View>

              <Pressable
                accessibilityLabel={t("auth.signIn.forgotPassword")}
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => navigation.navigate("PasswordRecovery")}
                style={styles.forgotPasswordLink}
                testID="forgot-password-link"
              >
                <AppText style={styles.forgotPasswordText}>
                  {t("auth.signIn.forgotPassword")}
                </AppText>
              </Pressable>

              <AuthFormError message={formError} />

              <GetStartedButton
                disabled={submitDisabled}
                label={t("auth.signIn.submit")}
                loading={signInMutation.isPending}
                onPress={() => void onSubmit()}
                testID="submit-button"
              />

              <View style={styles.footer}>
                <AppText style={styles.footerText}>{t("auth.signIn.noAccount")}</AppText>
                <Pressable
                  accessibilityLabel={t("auth.signIn.signUpAction")}
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={createAccount}
                  testID="sign-up-link"
                >
                  <AppText style={styles.footerAction}>{t("auth.signIn.signUpAction")}</AppText>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function isNetworkError(error: unknown) {
  return error instanceof ApiError && (error.code === "NETWORK_ERROR" || error.status === 0);
}

const styles = StyleSheet.create({
  at: {
    color: colors.neutrals[400],
    fontFamily: fontFamily.primary.regular,
    fontSize: 16
  },
  content: {
    paddingBottom: 16,
    paddingHorizontal: 24
  },
  fields: {
    gap: 10,
    marginTop: 22
  },
  footer: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    justifyContent: "center",
    marginTop: 16,
    minHeight: 44
  },
  footerAction: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 14
  },
  footerText: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 14
  },
  forgotPasswordLink: {
    alignSelf: "flex-end",
    marginBottom: 18,
    marginTop: 12,
    minHeight: 24
  },
  forgotPasswordText: {
    color: colors.primary[500],
    fontFamily: fontFamily.primary.semiBold,
    fontSize: 13.5
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: WELCOME_BACKGROUND,
    flex: 1,
    overflow: "hidden"
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "flex-end"
  },
  subtitle: {
    color: "#BFBFBF",
    fontFamily: fontFamily.primary.regular,
    fontSize: 15.5,
    lineHeight: 22,
    marginTop: 12
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.display.bold,
    fontSize: 32,
    letterSpacing: -0.64,
    lineHeight: 34,
    marginTop: 14
  },
  wordmark: {
    color: "#00E2A9",
    fontFamily: fontFamily.display.bold,
    fontSize: 30
  }
});
