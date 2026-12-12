import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@web/components/ui/trace";
import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";

export function ReasoningTraceLine({
  text,
  running,
}: {
  text: string;
  running: boolean;
}) {
  const [open, setOpen] = useState<boolean>();
  const isOpen = open ?? running;
  const [opened, setOpened] = useState(isOpen);

  if (isOpen && !opened) {
    setOpened(true);
  }

  const line = (
    <TraceLine status={running ? "running" : undefined}>
      <TraceIcon>
        {running ? (
          <LoaderCircleIcon className="animate-spin" />
        ) : (
          <CircleCheckIcon />
        )}
      </TraceIcon>
      <TraceTitle>{running ? "Thinking" : "Thought"}</TraceTitle>
    </TraceLine>
  );

  if (text.length === 0) {
    return line;
  }

  return (
    <TraceCollapsible open={isOpen} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      {opened && (
        <TraceCollapsibleContent className="whitespace-pre-wrap">
          {text}
        </TraceCollapsibleContent>
      )}
    </TraceCollapsible>
  );
}
