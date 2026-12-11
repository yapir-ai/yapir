import type { CodeHighlighterPlugin } from "@streamdown/code";
import { cn } from "cn";
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Streamdown } from "streamdown";

let loadedCodePlugin: CodeHighlighterPlugin | undefined;

async function loadCodePlugin() {
  loadedCodePlugin ??= (await import("@streamdown/code")).code;

  return loadedCodePlugin;
}

export function Markdown({
  className,
  children,
  ...props
}: ComponentProps<typeof Streamdown>) {
  const hasCodeFence = children?.includes("```") ?? false;
  const [codePlugin, setCodePlugin] = useState(loadedCodePlugin);

  useEffect(() => {
    if (!hasCodeFence || codePlugin) {
      return;
    }

    let cancelled = false;

    async function load() {
      const plugin = await loadCodePlugin();

      if (!cancelled) {
        setCodePlugin(plugin);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [hasCodeFence, codePlugin]);

  return (
    <Streamdown
      className={cn(
        "size-full text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className
      )}
      plugins={codePlugin ? { code: codePlugin } : undefined}
      {...props}
    >
      {children}
    </Streamdown>
  );
}
