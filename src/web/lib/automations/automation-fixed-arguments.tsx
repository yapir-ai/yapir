import type {
  FixedArgument,
  FixedArguments,
} from "@server/lib/automations/automation.dto";
import {
  fixedArgumentChoices,
  fixedArgumentError,
} from "@server/lib/tools/capability-parameter";
import { Button } from "@web/components/ui/button";
import {
  Disclosure,
  DisclosureContent,
  DisclosureHeader,
  DisclosureTrigger,
} from "@web/components/ui/disclosure";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@web/components/ui/field";
import { Input } from "@web/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@web/components/ui/select";
import { Trash2 } from "lucide-react";
import { useId } from "react";

import type { AutomationCapability } from "./automation-catalog.queries";

type Parameter = NonNullable<AutomationCapability["parameters"]>[number];

const agentChooses = "Chosen by the agent";

function ParameterInput({
  schema,
  value,
  onChange,
  ...controlProps
}: {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  schema: Parameter["schema"];
  value?: FixedArgument;
  onChange: (value?: FixedArgument) => void;
}) {
  const choices = fixedArgumentChoices(schema);

  if (choices) {
    return (
      <Select<FixedArgument>
        value={value ?? null}
        onValueChange={(selected) => onChange(selected ?? undefined)}
      >
        <SelectTrigger {...controlProps} className="w-full">
          <SelectValue>
            {(selected: FixedArgument | null) =>
              String(selected ?? agentChooses)
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {[null, ...choices].map((choice) => (
            <SelectItem key={String(choice)} value={choice}>
              {String(choice ?? agentChooses)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  const isText = schema.type === "string";
  const parse = isText ? String : Number;

  return (
    <Input
      {...controlProps}
      type={isText ? "text" : "number"}
      placeholder={agentChooses}
      value={value === true || value === false ? String(value) : (value ?? "")}
      onChange={({ target }) =>
        onChange(target.value === "" ? undefined : parse(target.value))
      }
    />
  );
}

function FixedArgumentField({
  name,
  schema,
  value,
  onChange,
}: {
  name: string;
  schema?: Parameter["schema"];
  value?: FixedArgument;
  onChange: (value?: FixedArgument) => void;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  const error =
    value === undefined ? undefined : fixedArgumentError(schema, value);

  const controlProps = {
    id,
    "aria-invalid": error !== undefined,
    "aria-describedby": error && errorId,
  };

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>{name}</FieldLabel>
      {schema?.description && (
        <FieldDescription className="wrap-break-word">
          {schema.description}
        </FieldDescription>
      )}
      {schema ? (
        <ParameterInput
          {...controlProps}
          schema={schema}
          value={value}
          onChange={onChange}
        />
      ) : (
        <div className="flex gap-2">
          <Input {...controlProps} readOnly value={String(value)} />
          <Button
            type="button"
            variant="outline"
            aria-label={`Remove ${name}`}
            onClick={() => onChange()}
          >
            <Trash2 />
            Remove
          </Button>
        </div>
      )}
      <FieldError id={errorId} className="wrap-break-word">
        {error}
      </FieldError>
    </Field>
  );
}

export function FixedArgumentFields({
  label,
  parameters,
  fixedArguments,
  onChange,
}: {
  label: string;
  parameters: Parameter[];
  fixedArguments: FixedArguments;
  onChange: (fixedArguments: FixedArguments) => void;
}) {
  const schemas = new Map(parameters.map(({ name, schema }) => [name, schema]));
  const names = new Set([...schemas.keys(), ...Object.keys(fixedArguments)]);

  if (names.size === 0) {
    return null;
  }

  return (
    <Disclosure defaultOpen={Object.keys(fixedArguments).length > 0}>
      <DisclosureHeader>
        <DisclosureTrigger aria-label={`Fixed arguments of ${label}`}>
          Fixed arguments
        </DisclosureTrigger>
      </DisclosureHeader>
      <DisclosureContent
        role="group"
        aria-label={`Fixed arguments of ${label}`}
      >
        <div className="flex flex-col gap-3">
          {[...names].map((name) => (
            <FixedArgumentField
              key={name}
              name={name}
              schema={schemas.get(name)}
              value={fixedArguments[name]}
              onChange={(value) => {
                const others = Object.fromEntries(
                  Object.entries(fixedArguments).filter(
                    ([other]) => other !== name
                  )
                );

                onChange(
                  value === undefined ? others : { ...others, [name]: value }
                );
              }}
            />
          ))}
        </div>
      </DisclosureContent>
    </Disclosure>
  );
}
