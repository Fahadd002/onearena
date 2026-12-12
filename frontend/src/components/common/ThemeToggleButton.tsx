import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { StarButton } from "@/components/ui/star-button";

export const ThemeToggleButton: React.FC<{
  className?: string;
  /** Animated star border overlay. Defaults to true; set false to opt out. */
  star?: boolean;
}> = ({ className, star = true }) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <StarButton
      star={star}
      onClick={toggleTheme}
      type="button"
      aria-label="Toggle color theme"
      className={`flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-theme-md transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className ?? ""}`}
    >
      {theme === "dark" && <Sun className="h-5 w-5" />}
      {theme === "light" && <Moon className="h-5 w-5" />}
    </StarButton>
  );
};
