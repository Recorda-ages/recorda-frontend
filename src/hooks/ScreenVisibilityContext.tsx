import { createContext, type PropsWithChildren, useContext } from "react";

const ScreenVisibilityContext = createContext(true);

/**
 * Tells the media inside a screen whether that screen is the one on top. Screens under
 * another one stay mounted in the stack, and their players would keep running (FIX-04).
 */
export function ScreenVisibilityProvider({
  children,
  visible
}: PropsWithChildren<{ visible: boolean }>) {
  return (
    <ScreenVisibilityContext.Provider value={visible}>{children}</ScreenVisibilityContext.Provider>
  );
}

/** True outside any provider, so components rendered on their own keep playing. */
export function useIsScreenVisible() {
  return useContext(ScreenVisibilityContext);
}
