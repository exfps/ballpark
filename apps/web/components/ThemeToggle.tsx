"use client";
import { useEffect, useState } from "react";

type Theme = "dark" | "light";

/** Switches between the dark default and a light theme, and remembers the choice in this browser. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  }, []);

  const flip = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    setTheme(next);
    try {
      localStorage.setItem("ballpark-theme", next);
    } catch {
      // Storage can be blocked; the choice then lasts until the page is closed.
    }
  };

  return (
    <button type="button" className="themebtn" onClick={flip} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
