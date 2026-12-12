import { useHotkey } from "@tanstack/react-hotkeys";
import { Shortcut } from "@web/components/shortcut";
import { Button } from "@web/components/ui/button";
import { Search } from "lucide-react";
import { Suspense, lazy, useState } from "react";

import { appHotkeys } from "./app-hotkeys";

const CommandPaletteDialog = lazy(async () => ({
  default: (await import("./command-palette-dialog")).CommandPaletteDialog,
}));

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  function toggle(next: boolean) {
    if (next) {
      setMounted(true);
    }

    setOpen(next);
  }

  useHotkey(appHotkeys["palette.open"], () => toggle(!open));

  return (
    <>
      <Button variant="outline" onClick={() => toggle(true)}>
        <Search />
        Search
        <Shortcut appHotkey={appHotkeys["palette.open"]} />
      </Button>
      {mounted && (
        <Suspense>
          <CommandPaletteDialog open={open} onOpenChange={toggle} />
        </Suspense>
      )}
    </>
  );
}
