import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { AppText, useToast } from "@/components/ui";
import { TrendTemplate } from "@/features/trends/components/TrendTemplate";
import { fontFamily } from "@/theme";

import { GetStartedButton } from "../components/GetStartedButton";
import { SignUpScaffold } from "../components/SignUpScaffold";
import { firstTrendDraft } from "../state/firstTrendDraft";

const BENEFITS = [
  { icon: "account-multiple", key: "taste" },
  { icon: "fire", key: "weekly" },
  { icon: "account", key: "profile" }
] as const;

/**
 * Why to create an account, shown when posting the first card (or when someone starts
 * without one). Only e-mail sign-up for now; "Not now" keeps the card on the device screen.
 */
export function SignUpIntroScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const draft = firstTrendDraft.get();

  return (
    <SignUpScaffold
      backLabel={t("trends.back")}
      floatingBack
      footer={
        <>
          <GetStartedButton
            label={t("getStarted.intro.email")}
            onPress={() => navigation.navigate("SignUpDetails")}
            testID="sign-up-intro-email"
          />
          <View style={styles.links}>
            <GetStartedButton
              label={t("getStarted.intro.notNow")}
              onPress={() => {
                if (draft) showToast(t("getStarted.intro.keptCard"));
                navigation.goBack();
              }}
              style={styles.link}
              testID="sign-up-intro-not-now"
              variant="ghost"
            />
            <GetStartedButton
              label={t("getStarted.intro.hasAccount")}
              onPress={() => navigation.navigate("Login")}
              style={styles.link}
              testID="sign-up-intro-sign-in"
              variant="ghost"
            />
          </View>
        </>
      }
      headerTitle={t("getStarted.intro.header")}
      onBack={() => navigation.goBack()}
      testID="sign-up-intro-screen"
    >
      {draft ? (
        <View style={styles.thumb} testID="sign-up-intro-card">
          <TrendTemplate
            itemCount={draft.preview.itemCount}
            itemType={draft.preview.itemType}
            items={draft.preview.items}
            layout={draft.preview.layout}
            showNames={draft.preview.showNames !== false}
            theme={draft.preview.theme}
            title={draft.preview.title}
            width={96}
          />
        </View>
      ) : null}
      <AppText accessibilityRole="header" style={styles.title}>
        {draft ? t("getStarted.intro.titleWithCard") : t("getStarted.intro.title")}
      </AppText>
      <AppText style={styles.body}>
        {draft ? t("getStarted.intro.bodyWithCard") : t("getStarted.intro.body")}
      </AppText>
      <View style={styles.benefits}>
        {BENEFITS.map(({ icon, key }) => (
          <View key={key} style={styles.benefit}>
            <View style={styles.benefitIcon}>
              <Icon color="#00E2A9" size={18} source={icon} />
            </View>
            <View style={styles.benefitCopy}>
              <AppText style={styles.benefitTitle}>
                {t(`getStarted.intro.benefits.${key}.title`)}
              </AppText>
              <AppText style={styles.benefitText}>
                {t(`getStarted.intro.benefits.${key}.text`)}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </SignUpScaffold>
  );
}

const styles = StyleSheet.create({
  benefit: {
    flexDirection: "row",
    gap: 12
  },
  benefitCopy: {
    flex: 1
  },
  benefitIcon: {
    alignItems: "center",
    backgroundColor: "rgba(0,226,169,0.12)",
    borderRadius: 12,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  benefitText: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2
  },
  benefitTitle: {
    color: "#EAEAEA",
    fontFamily: fontFamily.primary.bold,
    fontSize: 14
  },
  benefits: {
    gap: 16,
    marginTop: 24
  },
  body: {
    color: "#A9A9A9",
    fontFamily: fontFamily.primary.regular,
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 8
  },
  link: {
    flex: 1
  },
  links: {
    flexDirection: "row"
  },
  thumb: {
    alignSelf: "center",
    borderRadius: 6,
    marginBottom: 18,
    overflow: "hidden",
    transform: [{ rotate: "-3deg" }]
  },
  title: {
    color: "#FFFFFF",
    fontFamily: fontFamily.primary.bold,
    fontSize: 23,
    lineHeight: 29
  }
});
