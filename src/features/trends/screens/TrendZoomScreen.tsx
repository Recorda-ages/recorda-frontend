import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import { Loading } from "@/components/ui";

import { TrendTemplate } from "../components/TrendTemplate";
import { useTrendResponse } from "../hooks/useTrendQueries";
import { toTemplateItems } from "../utils/toTemplateItems";

/**
 * The card on its own, as large as the screen allows. Tapping a post's card only zooms it:
 * a tap anywhere (or the close button) brings you back.
 */
export function TrendZoomScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "TrendZoom">>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const response = useTrendResponse(params.responseId);
  const free = height - insets.top - insets.bottom - 96;
  const cardWidth = Math.floor(Math.min(width - 32, (free * 9) / 16));
  const data = response.data;

  return (
    <Pressable
      accessibilityHint={t("trends.closeZoomHint")}
      accessible={false}
      onPress={() => navigation.goBack()}
      style={styles.screen}
      testID="trend-zoom-screen"
    >
      <StatusBar style="light" />
      <Pressable
        accessibilityLabel={t("trends.close")}
        accessibilityRole="button"
        hitSlop={10}
        onPress={() => navigation.goBack()}
        style={[styles.close, { top: insets.top + 8 }]}
        testID="trend-zoom-close"
      >
        <Icon color="#FFFFFF" size={24} source="close" />
      </Pressable>
      <View style={styles.center}>
        {data ? (
          <View style={styles.card}>
            <TrendTemplate
              itemCount={data.trend.item_count}
              itemType={data.trend.item_type}
              items={toTemplateItems(data.items)}
              layout={data.layout}
              showNames={data.show_names !== false}
              theme={data.theme}
              title={data.trend.title}
              width={cardWidth}
            />
          </View>
        ) : (
          <Loading label={t("trends.loading")} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    overflow: "hidden"
  },
  center: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center"
  },
  close: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    position: "absolute",
    right: 12,
    width: 44,
    zIndex: 1
  },
  screen: {
    backgroundColor: "rgba(6,10,9,0.96)",
    flex: 1
  }
});
