import { Monitor, Sun, Moon } from "lucide-react";
import { useTheme } from "./ThemeProvider";

const OPTIONS = [
  { value: "system" as const, icon: Monitor, label: "System" },
  { value: "light" as const, icon: Sun, label: "Light" },
  { value: "dark" as const, icon: Moon, label: "Dark" },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const activeIndex = OPTIONS.findIndex((o) => o.value === theme);

  return (
    <div className="relative flex items-center rounded-full bg-muted p-1">
      {/* Sliding indicator */}
      <div
        className="absolute h-[calc(100%-8px)] w-[calc(33.333%-2px)] rounded-full bg-background shadow-sm transition-transform duration-200 ease-in-out"
        style={{ transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 4}px))` }}
      />
      {OPTIONS.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          onClick={() => setTheme(value)}
          className="relative z-10 flex items-center justify-center rounded-full p-1.5 text-muted-foreground transition-colors hover:text-foreground data-[active=true]:text-foreground"
          data-active={theme === value}
          title={label}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  );
}
