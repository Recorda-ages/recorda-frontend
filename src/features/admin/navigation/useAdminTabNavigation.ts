import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useCallback } from "react";

import type { RootStackParamList } from "@/app/navigation/RootNavigator";
import type { AdminBottomTab } from "../components/AdminBottomNavigation";

const destinations = {
  reports: "AdminReports",
  users: "AdminUsers",
  auditLog: "AdminAuditLog"
} as const;

export function useAdminTabNavigation() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return useCallback(
    (tab: AdminBottomTab) => {
      const name = destinations[tab];
      const { routes } = navigation.getState();
      // As seções são destinos raiz. Descarta detalhes e reutiliza a rota quando disponível.
      if (routes.length === 1 && routes[0].name === name) return;
      const existing = routes.find((item) => item.name === name);
      const route = { name, key: existing?.key };
      navigation.reset({ index: 0, routes: [route] });
    },
    [navigation]
  );
}
