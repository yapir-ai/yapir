import { useLiveQuery } from "@tanstack/react-db";
import { useFieldPresentation } from "@web/components/form/app-form";
import { Button } from "@web/components/ui/button";
import { Spinner } from "@web/components/ui/spinner";
import { client } from "@web/lib/api";
import { defaultsQuery } from "@web/lib/defaults/defaults.queries";
import { toastError } from "@web/lib/errors";
import { parseResponse } from "hono/client";
import { Undo2, WandSparkles } from "lucide-react";
import { useState, useTransition } from "react";

export function TriggerExpressionFill({ type }: { type: string }) {
  const { field } = useFieldPresentation<string>();
  const { data: defaults } = useLiveQuery(defaultsQuery());
  const [isPending, startFill] = useTransition();
  const [filled, setFilled] = useState<{ text: string; expression: string }>();

  if (!defaults?.modelProviderId) {
    return null;
  }

  function fill() {
    const text = field.state.value;

    startFill(async () => {
      const result = await parseResponse(
        client.api.automations["trigger-expressions"].$post({
          json: { type, text },
        })
      ).catch(toastError);

      if (result && field.form.getFieldValue(field.name) === text) {
        field.handleChange(result.expression);
        setFilled({ text, expression: result.expression });
      }
    });
  }

  if (
    filled?.expression === field.state.value &&
    filled.text !== field.state.value
  ) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => field.handleChange(filled.text)}
      >
        <Undo2 data-icon="inline-start" />
        Undo
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      disabled={isPending}
      onMouseDown={(event) => event.preventDefault()}
      onClick={fill}
    >
      {isPending ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <WandSparkles data-icon="inline-start" />
      )}
      Write with AI
    </Button>
  );
}
