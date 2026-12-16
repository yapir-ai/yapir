import type { FixedArguments } from "@server/lib/automations/automation.dto";
import {
  Disclosure,
  DisclosureContent,
  DisclosureHeader,
  DisclosureTrigger,
} from "@web/components/ui/disclosure";
import { Field, FieldDescription, FieldLabel } from "@web/components/ui/field";
import { Input } from "@web/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@web/components/ui/select";
import { useId } from "react";

import type { AutomationCapability } from "./automation-catalog.queries";

type Parameter = NonNullable<AutomationCapability["parameters"]>[number];

const agentChooses = "Chosen by the agent";

const booleanOptions = [
  { value: null, label: agentChooses },
  { value: "true", label: "true" },
  { value: "false", label: "false" },
];

function ParameterField({
  id,
  parameter,
  value,
  onChange,
}: {
  id: string;
  parameter: Parameter;
  value?: FixedArguments[string];
  onChange: (value?: FixedArguments[string]) => void;
}) {
  if (parameter.type === "boolean") {
    return (
      <Select
        items={booleanOptions}
        value={value === undefined ? null : String(value)}
        onValueChange={(selected) =>
          onChange(selected === null ? undefined : selected === "true")
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue>
            {(selected: string | null) =>
              booleanOptions.find((option) => option.value === selected)?.label
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {booleanOptions.map((option) => (
            <SelectItem key={option.value ?? ""} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  const parse = parameter.type === "number" ? Number : String;

  return (
    <Input
      id={id}
      type={parameter.type === "number" ? "number" : "text"}
      placeholder={agentChooses}
      value={value === undefined ? "" : String(value)}
      onChange={({ target }) =>
        onChange(target.value === "" ? undefined : parse(target.value))
      }
    />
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
  const id = useId();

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
          {parameters.map((parameter) => {
            const parameterId = `${id}-${parameter.name}`;

            return (
              <Field key={parameter.name}>
                <FieldLabel htmlFor={parameterId}>{parameter.name}</FieldLabel>
                {parameter.description && (
                  <FieldDescription className="wrap-break-word">
                    {parameter.description}
                  </FieldDescription>
                )}
                <ParameterField
                  id={parameterId}
                  parameter={parameter}
                  value={fixedArguments[parameter.name]}
                  onChange={(value) => {
                    const others = Object.fromEntries(
                      Object.entries(fixedArguments).filter(
                        ([name]) => name !== parameter.name
                      )
                    );

                    onChange(
                      value === undefined
                        ? others
                        : { ...others, [parameter.name]: value }
                    );
                  }}
                />
              </Field>
            );
          })}
        </div>
      </DisclosureContent>
    </Disclosure>
  );
}
