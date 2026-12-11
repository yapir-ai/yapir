import { Button } from "@web/components/ui/button";

const suggestions = [
  "How do I set up a code review agent?",
  "Which events can trigger an automation?",
  "How do I connect my coding agent to Yapir?",
  "What can I do on this page?",
];

export function AssistantSuggestions({
  onSend,
}: {
  onSend: (text: string) => Promise<void>;
}) {
  return (
    <div className="scroll-fade-x flex scrollbar-none gap-2 overflow-x-auto overscroll-x-contain">
      {suggestions.map((suggestion) => (
        <Button
          key={suggestion}
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => {
            void onSend(suggestion);
          }}
        >
          {suggestion}
        </Button>
      ))}
    </div>
  );
}
