"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function ThemeSetting() {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser; render no selection on the server.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id="theme-label" className="font-bold">Theme</p>
        <p className="text-muted-foreground">Light, dark, or follow your system</p>
      </div>
      <ToggleGroup
        type="single"
        variant="outline"
        aria-labelledby="theme-label"
        value={mounted ? theme : undefined}
        onValueChange={(value) => value && setTheme(value)}
      >
        <ToggleGroupItem value="light">Light</ToggleGroupItem>
        <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
        <ToggleGroupItem value="system">System</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
