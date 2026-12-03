import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TextInput, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, useToast } from "@/components/ui";
import { useSignUpMutation } from "@/features/auth/hooks/useSignUpMutation";
import { getPostAuthDestination } from "@/features/auth/session";
import { getCurrentLanguage } from "@/features/language/languagePreference";
import { ApiError } from "@/services/api";
import { fontFamily } from "@/theme";

import { getStartedService } from "../api/getStartedService";
import { GetStartedButton } from "../components/GetStartedButton";
import { SignUpScaffold, signUpStyles } from "../components/SignUpScaffold";
import { publishPendingFirstTrend } from "../hooks/publishPendingFirstTrend";
import { firstTrendDraft } from "../state/firstTrendDraft";
import { normalizeUsernameInput, USERNAME_MAX_LENGTH, usernameProblem } from "../utils/username";

const CHECK_DEBOUNCE_MS = 350;

function conflictFields(error: unknown): string[] {
  if (!(error instanceof ApiError) || (error.status !== 409 && error.status !== 422)) return [];
  const details = error.details as { fields?: { field?: string }[] } | null;
  return (details?.fields ?? []).flatMap((item) => (item.field ? [item.field] : []));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Sign-up step 2 of 2: the @, checked as it is typed, then the account is created. */
export function SignUpHandleScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, "SignUpHandle">>();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const signUp = useSignUpMutation();
  const [username, setUsername] = useState(params.suggestion);
  const [debounced, setDebounced] = useState(params.suggestion);
  const [taken, setTaken] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const hasCard = Boolean(firstTrendDraft.get());

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(username), CHECK_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [username]);

  const problem = usernameProblem(username);
  const availability = useQuery({
    enabled: !usernameProblem(debounced),
    queryFn: ({ signal }) => getStartedService.checkUsername(debounced, signal),
    queryKey: ["get-started", "username", debounced],
    retry: false,
    staleTime: 30_000
  });
  const settled = debounced === username && !availability.isFetching;
  const isTaken = taken === username || (settled && availability.data?.available === false);
  const isAvailable = !problem && !isTaken && settled && availability.data?.available === true;

  let message: string | null = null;
  if (problem === "short") message = t("getStarted.handle.short");
  else if (problem === "invalid") message = t("getStarted.handle.invalid");
  else if (isTaken) message = t("getStarted.handle.taken", { username });
  else if (isAvailable) message = t("getStarted.handle.available", { username });

  const submit = async () => {
    if (problem || isTaken || signUp.isPending) return;
    setFormError(null);
    try {
      const response = await signUp.mutateAsync({
        email: params.email,
        language: getCurrentLanguage(),
        name: params.name,
        password: params.password,
        username
      });
      const posted = await publishPendingFirstTrend(response.user.user_id);
      showToast(
        posted === "posted" || posted === "already-posted"
          ? t("getStarted.handle.createdWithCard")
          : posted === "failed"
            ? t("getStarted.handle.createdCardFailed")
            : t("getStarted.handle.created")
      );
      navigation.reset({ index: 0, routes: [{ name: getPostAuthDestination(response.user) }] });
    } catch (error) {
      const fields = conflictFields(error);
      if (fields.includes("username")) {
        setTaken(username);
        return;
      }
      if (fields.includes("email")) {
        setFormError(t("getStarted.handle.emailTaken"));
        return;
      }
      setFormError(
        error instanceof ApiError && error.status !== 0
          ? t("getStarted.handle.genericError")
          : t("getStarted.handle.networkError")
      );
    }
  };

  return (
    <SignUpScaffold
      backLabel={t("trends.back")}
      description={t("getStarted.handle.description")}
      footer={
        <>
          {formError ? (
            <AppText accessibilityLiveRegion="polite" style={signUpStyles.error}>
              {formError}
            </AppText>
          ) : null}
          <GetStartedButton
            disabled={Boolean(problem) || isTaken}
            label={hasCard ? t("getStarted.handle.submitWithCard") : t("getStarted.handle.submit")}
            loading={signUp.isPending}
            onPress={() => void submit()}
            testID="sign-up-handle-submit"
          />
        </>
      }
      headerTitle={t("getStarted.intro.header")}
      onBack={() => navigation.goBack()}
      step={t("getStarted.handle.step")}
      testID="sign-up-handle-screen"
      title={t("getStarted.handle.title")}
    >
      <View style={signUpStyles.field}>
        <AppText style={signUpStyles.label}>{t("getStarted.handle.label")}</AppText>
        <View>
          <AppText style={styles.prefix}>@</AppText>
          <TextInput
            accessibilityLabel={t("getStarted.handle.label")}
            autoCapitalize="none"
            autoComplete="username-new"
            autoCorrect={false}
            maxLength={USERNAME_MAX_LENGTH}
            onChangeText={(text) => setUsername(normalizeUsernameInput(text))}
            style={[
              signUpStyles.input,
              styles.input,
              problem || isTaken ? signUpStyles.inputError : null
            ]}
            testID="sign-up-username"
            textContentType="username"
            value={username}
          />
        </View>
        {message ? (
          <AppText
            accessibilityLiveRegion="polite"
            style={[signUpStyles.help, isAvailable ? signUpStyles.ok : signUpStyles.error]}
            testID="sign-up-username-message"
          >
            {message}
          </AppText>
        ) : null}
      </View>
      <View style={styles.preview}>
        <View style={styles.avatar}>
          <AppText style={styles.avatarText}>{initials(params.name)}</AppText>
        </View>
        <View style={styles.previewCopy}>
          <AppText numberOfLines={1} style={styles.previewName}>
            {params.name}
          </AppText>
          <AppText numberOfLines={1} style={styles.previewHandle}>
            @{username || t("getStarted.handle.placeholder")}
          </AppText>
        </View>
      </View>
    </SignUpScaffold>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    backgroundColor: "rgba(0,226,169,0.12)",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40
  },
  avatarText: {
    color: "#00E2A9",
    fontFamily: fontFamily.primary.bold,
    fontSize: 15
  },
  input: {
    paddingLeft: 28
  },
  prefix: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 16,
    left: 12,
    position: "absolute",
    top: 13,
    zIndex: 1
  },
  preview: {
    alignItems: "center",
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
    padding: 12
  },
  previewCopy: {
    flex: 1,
    minWidth: 0
  },
  previewHandle: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 13
  },
  previewName: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.bold,
    fontSize: 15
  }
});
