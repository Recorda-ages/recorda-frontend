import { StyleSheet, View } from "react-native";
import { type RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp
} from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
  AdminAccessGuard,
  AdminAuditLogScreen,
  AdminBottomNavigation,
  type AdminBottomTab,
  AdminReportDetailScreen,
  AdminReportsScreen
} from "@/features/admin";
import type { AdminUserRow } from "@/features/admin/types";
import { AdminScreenLayout } from "@/features/admin/components/AdminScreenLayout";
import { AdminUserDetailScreen } from "@/features/admin/users/screens/AdminUserDetailScreen";
import { AdminUsersScreen } from "@/features/admin/users/screens/AdminUsersScreen";
import { ADMIN_USERS_QUERY_KEY } from "@/features/admin/users/queryKeys";
import { adminModerationService } from "@/features/admin/services/adminUserService";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { AdminUserActions } from "@/features/moderation/components/AdminUserActions";

import { pressTab, TabScreenInsets, useSlideTabTransition } from "./tabBar";
import type {
  AdminAuditLogStackParamList,
  AdminReportsStackParamList,
  AdminTabParamList,
  AdminUsersStackParamList,
  RootStackParamList
} from "./types";

const Tab = createBottomTabNavigator<AdminTabParamList>();
const ReportsStack = createNativeStackNavigator<AdminReportsStackParamList>();
const UsersStack = createNativeStackNavigator<AdminUsersStackParamList>();
const AuditLogStack = createNativeStackNavigator<AdminAuditLogStackParamList>();

const TAB_ROUTES: Record<AdminBottomTab, keyof AdminTabParamList> = {
  auditLog: "AdminAuditLogTab",
  reports: "AdminReportsTab",
  users: "AdminUsersTab"
};

const TABS_BY_ROUTE: Record<keyof AdminTabParamList, AdminBottomTab> = {
  AdminAuditLogTab: "auditLog",
  AdminReportsTab: "reports",
  AdminUsersTab: "users"
};

function AdminTabBar(props: BottomTabBarProps) {
  const focused = props.state.routes[props.state.index].name as keyof AdminTabParamList;

  return (
    <AdminBottomNavigation
      activeTab={TABS_BY_ROUTE[focused]}
      onPress={(tab) => pressTab(props, TAB_ROUTES[tab])}
    />
  );
}

function useModerationActions(compact: boolean) {
  const queryClient = useQueryClient();
  const currentUser = useCurrentUser();

  return function renderModerationActions(user: AdminUserRow) {
    return (
      <View style={styles.userModerationActions}>
        <AdminUserActions
          compact={compact}
          currentAdmin={
            currentUser
              ? {
                  role: currentUser.role,
                  user_id: currentUser.user_id,
                  username: currentUser.username
                }
              : null
          }
          moderationService={adminModerationService}
          onMutationSuccess={() => {
            void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
            void queryClient.invalidateQueries({
              queryKey: [...ADMIN_USERS_QUERY_KEY, "detail"]
            });
          }}
          targetUser={user}
        />
      </View>
    );
  };
}

function AdminReportsRoute() {
  return (
    <AdminAccessGuard>
      <AdminReportsScreen />
    </AdminAccessGuard>
  );
}

function AdminUsersRoute() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const renderModerationActions = useModerationActions(true);

  return (
    <AdminAccessGuard>
      <AdminScreenLayout
        showUsername={false}
        title={t("admin.users.title")}
        testID="admin-users-route"
      >
        <AdminUsersScreen
          onViewHistory={(userId) =>
            navigation.navigate("AdminUserDetail", { userId }, { pop: true })
          }
          renderModerationActions={renderModerationActions}
        />
      </AdminScreenLayout>
    </AdminAccessGuard>
  );
}

function AdminReportDetailRoute() {
  const route = useRoute<RouteProp<RootStackParamList, "AdminReportDetail">>();

  return (
    <AdminAccessGuard>
      <AdminReportDetailScreen
        targetId={route.params.targetId}
        targetType={route.params.targetType}
      />
    </AdminAccessGuard>
  );
}

function AdminUserDetailRoute() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "AdminUserDetail">>();
  const renderModerationActions = useModerationActions(false);

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("Admin", { screen: "AdminUsersTab" });
  };

  return (
    <AdminAccessGuard>
      <AdminScreenLayout
        back={{ label: t("admin.userDetail.back"), onPress: goBack }}
        showUsername={false}
        title={t("admin.userDetail.title")}
        testID="admin-user-detail-route"
      >
        <AdminUserDetailScreen
          onBack={goBack}
          onCopyUserId={async (userId) => {
            const { setStringAsync } = await import("expo-clipboard");
            const copied = await setStringAsync(userId);
            if (!copied) throw new Error("Clipboard unavailable.");
          }}
          renderModerationActions={renderModerationActions}
          userId={route.params.userId}
        />
      </AdminScreenLayout>
    </AdminAccessGuard>
  );
}

function AdminAuditLogRoute() {
  return (
    <AdminAccessGuard>
      <AdminAuditLogScreen />
    </AdminAccessGuard>
  );
}

function ReportsStackNavigator() {
  return (
    <ReportsStack.Navigator screenOptions={{ headerShown: false }}>
      <ReportsStack.Screen name="AdminReports" component={AdminReportsRoute} />
      <ReportsStack.Screen name="AdminReportDetail" component={AdminReportDetailRoute} />
      <ReportsStack.Screen name="AdminUserDetail" component={AdminUserDetailRoute} />
    </ReportsStack.Navigator>
  );
}

function UsersStackNavigator() {
  return (
    <UsersStack.Navigator screenOptions={{ headerShown: false }}>
      <UsersStack.Screen name="AdminUsers" component={AdminUsersRoute} />
      <UsersStack.Screen name="AdminUserDetail" component={AdminUserDetailRoute} />
    </UsersStack.Navigator>
  );
}

function AuditLogStackNavigator() {
  return (
    <AuditLogStack.Navigator screenOptions={{ headerShown: false }}>
      <AuditLogStack.Screen name="AdminAuditLog" component={AdminAuditLogRoute} />
    </AuditLogStack.Navigator>
  );
}

/** Admin area: same model as the main tabs, each section a root with its own stack. */
export function AdminTabs() {
  const slideTransition = useSlideTabTransition();

  return (
    <Tab.Navigator
      screenLayout={({ children }) => <TabScreenInsets>{children}</TabScreenInsets>}
      screenOptions={{ ...slideTransition, headerShown: false }}
      tabBar={(props) => <AdminTabBar {...props} />}
    >
      <Tab.Screen name="AdminReportsTab" component={ReportsStackNavigator} />
      <Tab.Screen name="AdminUsersTab" component={UsersStackNavigator} />
      <Tab.Screen name="AdminAuditLogTab" component={AuditLogStackNavigator} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  userModerationActions: { width: "100%" }
});
