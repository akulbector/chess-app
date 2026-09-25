"use client";

import { useSettings } from "./SettingsProvider";

/** Checkbox for the auto-next setting, shown in trainers that step through a list. */
export function AutoNextToggle() {
  const { settings, update } = useSettings();
  return (
    <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
      <input type="checkbox" checked={settings.autoNext} onChange={(event) => update({ autoNext: event.target.checked })} />
      Auto-next after each one
    </label>
  );
}
