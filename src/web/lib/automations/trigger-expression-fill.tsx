import { useLiveQuery } from "@tanstack/react-db";
import { useFieldPresentation } from "@web/components/form/app-form";
import {
  InputGroupAddon,
  InputGroupButton,
} from "@web/components/ui/input-group";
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

  return (
    <InputGroupAddon align="block-end">
      {filled?.expression === field.state.value &&
      filled.text !== field.state.value ? (
        <InputGroupButton
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => field.handleChange(filled.text)}
        >
          <Undo2 />
          Undo
        </InputGroupButton>
      ) : (
        <InputGroupButton
          disabled={isPending || !field.state.value.trim()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={fill}
        >
          {isPending ? <Spinner /> : <WandSparkles />}
          Generate CEL
        </InputGroupButton>
      )}
    </InputGroupAddon>
  );
}
