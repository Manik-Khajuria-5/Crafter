import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme, type Theme } from "./theme";

const NEXT: Record<Theme, Theme> = { light: "dark", dark: "system", system: "light" };
const ICONS = { light: Sun, dark: Moon, system: Monitor };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const Icon = ICONS[theme];
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(NEXT[theme])} aria-label="Change theme" title={`Theme: ${theme}`}>
      <Icon aria-hidden />
    </Button>
  );
}
