"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
const preference = () => {
  try {
    const value = localStorage.getItem("nexo-theme");
    if (value) return value === "dark";
  } catch {}
  return matchMedia("(prefers-color-scheme: dark)").matches;
};
function subscribe(fn: () => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", fn);
  window.addEventListener("storage", fn);
  return () => {
    media.removeEventListener("change", fn);
    window.removeEventListener("storage", fn);
  };
}
export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, preference, () => false);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={dark ? "Activar tema claro" : "Activar tema oscuro"}
      aria-pressed={dark}
      onClick={() => {
        try {
          localStorage.setItem("nexo-theme", dark ? "light" : "dark");
        } catch {}
        window.dispatchEvent(new Event("storage"));
      }}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
      <span>{dark ? "Claro" : "Oscuro"}</span>
    </button>
  );
}
