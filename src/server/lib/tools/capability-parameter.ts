import { FixedArgumentSchema } from "@server/lib/automations/automation.dto";
import type {
  FixedArgument,
  FixedArguments,
} from "@server/lib/automations/automation.dto";
import { z } from "zod";

type JsonSchema = z.core.JSONSchema.JSONSchema;

export const ParameterSchema = z.looseObject({
  type: z.enum(["string", "number", "integer", "boolean"]),
  description: z.string().optional(),
  enum: z.array(FixedArgumentSchema.nullable()).optional(),
});

export interface CapabilityParameter {
  name: string;
  schema: z.infer<typeof ParameterSchema>;
}

interface ParameterizedCapability {
  label: string;
  parameters?: CapabilityParameter[];
}

type Rule = (schema: JsonSchema) => z.ZodType;

const rules = {
  type: z.fromJSONSchema,
  enum: (schema) => z.literal(schema.enum!),
  const: z.fromJSONSchema,
  minimum: z.fromJSONSchema,
  maximum: z.fromJSONSchema,
  exclusiveMinimum: z.fromJSONSchema,
  exclusiveMaximum: z.fromJSONSchema,
  multipleOf: z.fromJSONSchema,
  minLength: z.fromJSONSchema,
  maxLength: z.fromJSONSchema,
  pattern: ({ type, pattern }) =>
    type === "string" ? z.string().regex(new RegExp(pattern!, "u")) : z.any(),
  format: (schema) =>
    schema.format === "uri-reference" ? z.any() : z.fromJSONSchema(schema),
} satisfies Record<string, Rule>;

function supportedRule(rule: Rule, schema: JsonSchema) {
  try {
    return rule(schema);
  } catch {
    return z.any();
  }
}

function argumentSchema(schema: CapabilityParameter["schema"]) {
  let accepted: z.ZodType = z.any();

  for (const [name, rule] of Object.entries<Rule>(rules)) {
    if (Object.hasOwn(schema, name)) {
      accepted = accepted.and(
        supportedRule(rule, { type: schema.type, [name]: schema[name] })
      );
    }
  }

  return accepted;
}

export function fixedArgumentError(
  schema: CapabilityParameter["schema"] | undefined,
  value: FixedArgument
) {
  return schema
    ? argumentSchema(schema).safeParse(value).error?.issues[0]?.message
    : "The tool does not have this parameter";
}

export function fixedArgumentChoices(schema: CapabilityParameter["schema"]) {
  const choices = schema.type === "boolean" ? [true, false] : schema.enum;
  const accepted = argumentSchema(schema);

  return choices?.filter(
    (choice): choice is FixedArgument => accepted.safeParse(choice).success
  );
}

export function fixedArgumentErrors(
  { label, parameters = [] }: ParameterizedCapability,
  fixedArguments: FixedArguments = {}
) {
  return Object.entries(fixedArguments).flatMap(([name, value]) => {
    const error = fixedArgumentError(
      parameters.find((parameter) => parameter.name === name)?.schema,
      value
    );

    return error ? [`Fixed argument ${name} of ${label}: ${error}`] : [];
  });
}
