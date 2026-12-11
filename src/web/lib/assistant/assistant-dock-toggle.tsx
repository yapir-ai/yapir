import { useHotkey } from "@tanstack/react-hotkeys";
import { useMatches } from "@tanstack/react-router";
import { Shortcut } from "@web/components/shortcut";
import { Button } from "@web/components/ui/button";
import { appHotkeys } from "@web/lib/shell/app-hotkeys";
import { Sparkles } from "lucide-react";

import { useCurrentAssistantChat } from "./assistant-chat";
import { useCurrentAssistantNudge, useNudgeOffer } from "./assistant-nudge";

export function useOnAssistantPage() {
  return useMatches({
    select: (matches) =>
      matches.some(
        ({ routeId }) =>
          routeId === "/assistant/" || routeId === "/assistant/$conversationId"
      ),
  });
}

export function AssistantDockToggle() {
  const { dockOpen, setDockOpen } = useCurrentAssistantChat();
  const { nudge } = useCurrentAssistantNudge();
  const offer = useNudgeOffer(!!nudge);

  useHotkey(appHotkeys["assistant.toggle"], () => {
    if (nudge && offer.offered) {
      offer.open(nudge);
    } else {
      setDockOpen(!dockOpen);
    }
  });

  return (
    <Button
      variant="outline"
      size="sm"
      aria-expanded={dockOpen}
      onClick={() => setDockOpen(!dockOpen)}
    >
      <Sparkles />
      Assistant
      <Shortcut appHotkey={appHotkeys["assistant.toggle"]} />
    </Button>
  );
}
