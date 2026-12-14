import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Whether the app is in the foreground. Media should not keep playing in the background. */
export function useAppForeground() {
  const [isForeground, setIsForeground] = useState(AppState.currentState !== "background");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setIsForeground(state === "active");
    });
    return () => subscription.remove();
  }, []);

  return isForeground;
}
