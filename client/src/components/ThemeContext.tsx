import { ConfigProvider, theme as antTheme } from "antd";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

// index.html repeats this key and rule so the first paint has the right colors.
export const THEME_KEY = "theme";
type Theme = "light" | "dark";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const storedTheme = (): Theme | null => {
  const value = window.localStorage.getItem(THEME_KEY);
  return value === "light" || value === "dark" ? value : null;
};

const systemTheme = (): Theme =>
  window.matchMedia(DARK_QUERY).matches ? "dark" : "light";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: "light",
  toggle: () => {},
});

export const useTheme = () => useContext(ThemeContext);

const antConfig = (theme: Theme) => ({
  algorithm:
    theme === "dark" ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(
    () => storedTheme() ?? systemTheme()
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    // Pop-up messages render outside this tree, so they need telling too.
    ConfigProvider.config({
      holderRender: (node) => (
        <ConfigProvider theme={antConfig(theme)}>{node}</ConfigProvider>
      ),
    });
  }, [theme]);

  // Follow the system setting until the visitor picks a theme.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => {
      if (!storedTheme()) setTheme(systemTheme());
    };
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(THEME_KEY, next);
    setTheme(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      <ConfigProvider theme={antConfig(theme)}>{children}</ConfigProvider>
    </ThemeContext.Provider>
  );
}
