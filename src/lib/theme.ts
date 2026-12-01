import { useState, useEffect } from "react";

export function setThemeMode(dark: boolean) {
  if (dark) {
    document.documentElement.classList.add("dark");
    localStorage.setItem("theme", "dark");
  } else {
    document.documentElement.classList.remove("dark");
    localStorage.setItem("theme", "light");
  }
}

export function toggleThemeMode(): boolean {
  const isDark = !document.documentElement.classList.contains("dark");
  setThemeMode(isDark);
  return isDark;
}

export function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );

  useEffect(() => {
    const el = document.documentElement;
    setIsDark(el.classList.contains("dark"));

    const observer = new MutationObserver(() => {
      setIsDark(el.classList.contains("dark"));
    });

    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}
