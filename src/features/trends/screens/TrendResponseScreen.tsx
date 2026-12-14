import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { GlassBackground, Button, ErrorState, Loading, ScreenHeader } from "@/components/ui";
import { ApiError } from "@/services/api";
import { spacing } from "@/theme";

import { TrendStoryPost } from "../components/TrendStoryPost";
import { useTrendPostController } from "../hooks/useTrendPostController";
import { useTrendResponse } from "../hooks/useTrendQueries";
import { TREND_SCREEN_BACKGROUND } from "../utils/screen";

/** One trend post on its own screen: opened from notifications, the trend page or a profile. */
export function TrendResponseScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, "TrendResponse">>();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [bodyHeight, setBodyHeight] = useState(0);
  const response = useTrendResponse(params.responseId);
  const { handlersFor, overlays } = useTrendPostController({
    onDeleted: () => navigation.goBack()
  });
  const gone = response.error instanceof ApiError && [403, 404].includes(response.error.status);

  const renderBody = () => {
    if (response.isPending) return <Loading label={t("trends.loading")} />;
    if (!response.data) {
      return (
        <View style={styles.feedback}>
          <ErrorState message={gone ? t("trends.responseUnavailable") : t("trends.loadError")} />
          {gone ? null : (
            <Button
              label={t("feed.retry")}
              onPress={() => void response.refetch()}
              variant="secondary"
            />
          )}
        </View>
      );
    }
    if (bodyHeight === 0) return null;
    return (
      <TrendStoryPost
        height={bodyHeight}
        response={response.data}
        width={width - 32}
        {...handlersFor(response.data)}
      />
    );
  };

  return (
    <View style={styles.screen} testID="trend-response-screen">
      <GlassBackground />
      <StatusBar style="light" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
        <ScreenHeader
          backLabel={t("trends.back")}
          onBack={() => navigation.goBack()}
          title={t("trends.label")}
        />
        <View
          onLayout={(event: LayoutChangeEvent) =>
            setBodyHeight(Math.floor(event.nativeEvent.layout.height))
          }
          style={styles.body}
          testID="trend-response-body"
        >
          {renderBody()}
        </View>
      </SafeAreaView>
      {overlays}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1
  },
  feedback: {
    gap: spacing[3],
    padding: spacing[4]
  },
  safe: {
    flex: 1
  },
  screen: {
    backgroundColor: TREND_SCREEN_BACKGROUND,
    flex: 1
  }
});
