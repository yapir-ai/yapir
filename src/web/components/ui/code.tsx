import { Input } from "@web/components/ui/input";
import { InputGroup, InputGroupTextarea } from "@web/components/ui/input-group";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

const codeProps = {
  spellCheck: false,
  autoCapitalize: "off",
  autoCorrect: "off",
} as const;

export function Code(props: ComponentProps<"code">) {
  return (
    <code
      data-slot="code"
      className="font-mono text-[0.9em] tabular-nums"
      {...props}
    />
  );
}

export function CodeInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <Input {...codeProps} className={cn("font-mono", className)} {...props} />
  );
}

export function CodeTextarea({
  className,
  addon,
  ...props
}: ComponentProps<"textarea"> & { addon?: ReactNode }) {
  return (
    <InputGroup>
      <InputGroupTextarea
        {...codeProps}
        className={cn("font-mono", className)}
        {...props}
      />
      {addon}
    </InputGroup>
  );
}
