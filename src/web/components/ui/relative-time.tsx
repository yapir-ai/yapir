import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@web/components/ui/tooltip";
import { useEffect, useRef, useState } from "react";

const relativeFormat = new Intl.RelativeTimeFormat("en", {
  numeric: "auto",
  style: "short",
});

const absoluteFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

const units = [
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
  ["second", 1],
] as const;

const month = 30 * 86_400;
const tooltipDelayMs = 300;

function relativeLabel(date: Date) {
  const seconds = (date.getTime() - Date.now()) / 1000;

  if (Math.abs(seconds) >= month) {
    return date.toLocaleDateString("en", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
    });
  }

  const [unit, duration] =
    units.find(([, length]) => Math.abs(seconds) >= length) ?? units[3];

  return relativeFormat.format(Math.round(seconds / duration), unit);
}

const timeClassName =
  "text-muted-foreground shrink-0 text-xs whitespace-nowrap tabular-nums";

export function RelativeTime({ date }: { date: string | Date }) {
  const [interactive, setInteractive] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const value = new Date(date);
  const iso = value.toISOString();
  const label = relativeLabel(value);

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!interactive) {
    return (
      <time
        dateTime={iso}
        className={timeClassName}
        onPointerEnter={() => {
          timer.current = window.setTimeout(() => {
            setInteractive(true);
            setOpen(true);
          }, tooltipDelayMs);
        }}
        onPointerLeave={() => {
          clearTimeout(timer.current);
        }}
        onFocus={() => {
          setInteractive(true);
          setOpen(true);
        }}
      >
        {label}
      </time>
    );
  }

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        render={<time dateTime={iso} className={timeClassName} />}
      >
        {label}
      </TooltipTrigger>
      <TooltipContent>{absoluteFormat.format(value)}</TooltipContent>
    </Tooltip>
  );
}
