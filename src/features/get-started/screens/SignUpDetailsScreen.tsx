import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { type ComponentProps, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText } from "@/components/ui";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/validation/signUpSchema";

import { GetStartedButton } from "../components/GetStartedButton";
import { SignUpScaffold, signUpStyles } from "../components/SignUpScaffold";
import { EMAIL_PATTERN, suggestUsername } from "../utils/username";

const PROBLEM_NAME = "name";
const PROBLEM_EMAIL = "email";
const PROBLEM_PASSWORD = "password";
type Problem = typeof PROBLEM_EMAIL | typeof PROBLEM_NAME | typeof PROBLEM_PASSWORD;

type FieldProps = ComponentProps<typeof TextInput> &
  Readonly<{ error: string | null; label: string }>;

function Field({ error, label, style, ...input }: FieldProps) {
  return (
    <View style={signUpStyles.field}>
      <AppText style={signUpStyles.label}>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#7F7F7F"
        style={[signUpStyles.input, error ? signUpStyles.inputError : null, style]}
        {...input}
      />
      {error ? (
        <AppText accessibilityLiveRegion="polite" style={signUpStyles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** Sign-up step 1 of 2: name, e-mail and password, checked in that order on Continue. */
export function SignUpDetailsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const passwordOk = password.length >= MIN_PASSWORD_LENGTH;

  const submit = () => {
    const found: Problem | null = !name.trim()
      ? "name"
      : !EMAIL_PATTERN.test(email.trim())
        ? "email"
        : !passwordOk
          ? "password"
          : null;
    setProblem(found);
    if (found) return;
    navigation.navigate("SignUpHandle", {
      email: email.trim(),
      name: name.trim(),
      password,
      suggestion: suggestUsername(name)
    });
  };

  // Typing in a field clears its message; the others keep theirs until Continue.
  const onName = (text: string) => {
    setName(text);
    if (problem === PROBLEM_NAME) setProblem(null);
  };
  const onEmail = (text: string) => {
    setEmail(text);
    if (problem === PROBLEM_EMAIL) setProblem(null);
  };
  const onPassword = (text: string) => {
    setPassword(text);
    if (problem === PROBLEM_PASSWORD) setProblem(null);
  };

  return (
    <SignUpScaffold
      backLabel={t("trends.back")}
      description={t("getStarted.details.description")}
      footer={
        <GetStartedButton
          label={t("getStarted.details.continue")}
          onPress={submit}
          testID="sign-up-details-continue"
        />
      }
      headerTitle={t("getStarted.intro.header")}
      onBack={() => navigation.goBack()}
      step={t("getStarted.details.step")}
      testID="sign-up-details-screen"
      title={t("getStarted.details.title")}
    >
      <Field
        autoCapitalize="words"
        autoComplete="name"
        error={problem === "name" ? t("getStarted.details.errors.name") : null}
        label={t("getStarted.details.name")}
        onChangeText={onName}
        testID="sign-up-name"
        textContentType="name"
        value={name}
      />
      <Field
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        error={problem === "email" ? t("getStarted.details.errors.email") : null}
        keyboardType="email-address"
        label={t("getStarted.details.email")}
        onChangeText={onEmail}
        testID="sign-up-email"
        textContentType="emailAddress"
        value={email}
      />
      <Field
        autoCapitalize="none"
        autoComplete="new-password"
        error={
          problem === "password"
            ? t("getStarted.details.errors.password", { min: MIN_PASSWORD_LENGTH })
            : null
        }
        label={t("getStarted.details.password")}
        onChangeText={onPassword}
        secureTextEntry
        testID="sign-up-password"
        textContentType="newPassword"
        value={password}
      />
      {problem === "password" ? null : (
        <AppText style={[signUpStyles.help, passwordOk ? signUpStyles.ok : null]}>
          {passwordOk
            ? t("getStarted.details.passwordOk")
            : t("getStarted.details.passwordHelp", { min: MIN_PASSWORD_LENGTH })}
        </AppText>
      )}
    </SignUpScaffold>
  );
}
