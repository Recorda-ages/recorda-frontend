import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { Keyboard, Platform } from "react-native";
import { Snackbar } from "react-native-paper";

const TOAST_DURATION_MS = 4000;

type ToastContextValue = {
  showToast: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: PropsWithChildren) {
  const [message, setMessage] = useState<string | null>(null);
  const showToast = useCallback((nextMessage: string) => setMessage(nextMessage), []);
  const dismissToast = useCallback(() => setMessage(null), []);
  const value = useMemo(() => ({ showToast }), [showToast]);
  const keyboardHeight = useKeyboardHeight();

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Snackbar
        duration={TOAST_DURATION_MS}
        onDismiss={dismissToast}
        testID="app-toast"
        visible={message !== null}
        // Above the keyboard when it is open, or the toast would be hidden behind it.
        wrapperStyle={keyboardHeight ? { bottom: keyboardHeight } : undefined}
      >
        {message}
      </Snackbar>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within a ToastProvider.");
  }

  return context;
}

function useKeyboardHeight() {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    // iOS announces the keyboard before it moves, so the toast moves with it.
    const show = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hide = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const subscriptions = [
      Keyboard.addListener(show, (event) => setHeight(event.endCoordinates.height)),
      Keyboard.addListener(hide, () => setHeight(0))
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  return height;
}
