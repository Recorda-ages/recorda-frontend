export const AndroidImportance = { DEFAULT: 3 };

export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn(async () => null);
export const getPermissionsAsync = jest.fn(async () => ({ canAskAgain: true, granted: true }));
export const requestPermissionsAsync = jest.fn(async () => ({ canAskAgain: true, granted: true }));
export const getExpoPushTokenAsync = jest.fn(async () => ({
  data: "ExponentPushToken[test]",
  type: "expo"
}));
export const getLastNotificationResponse = jest.fn(() => null);
export const clearLastNotificationResponse = jest.fn();
export const addNotificationResponseReceivedListener = jest.fn(() => ({ remove: jest.fn() }));

export type NotificationResponse = {
  notification: { request: { content: { data: Record<string, unknown> } } };
};
