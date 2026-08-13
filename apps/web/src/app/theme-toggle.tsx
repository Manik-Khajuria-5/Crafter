import { Button } from "@/components/ui/button";
import { useTheme, type Theme } from "./theme";

const NEXT: Record<Theme, Theme> = { light: "dark", dark: "system", system: "light" };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="sm" onClick={() => setTheme(NEXT[theme])} aria-label="Change theme">
      {theme}
    </Button>
  );
}
