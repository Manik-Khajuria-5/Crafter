import { Toaster } from "sonner";
import { useTheme } from "./theme";

export function AppToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" richColors closeButton />;
}
