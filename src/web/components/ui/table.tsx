import { createLink } from "@tanstack/react-router";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative -mx-2 overflow-x-clip px-2"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-xs", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:isolation-auto [&_tr]:border-b-0", className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "bg-muted/50 border-t font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "group/table-row relative isolate border-b [&_:is(button,a:not([data-slot=table-row-link]))]:relative",
        className
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "bg-background text-muted-foreground sticky top-(--app-header-height) z-10 h-8 px-3 text-left align-middle font-medium whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-border)] first:pl-0 last:pr-0 [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  );
}

const tableCellVariants = cva(
  "group-hover/table-row:first:before:bg-muted/50 group-has-aria-expanded/table-row:first:before:bg-muted/50 group-data-[state=selected]/table-row:first:before:bg-muted h-10 px-3 py-1 align-middle whitespace-nowrap first:pl-0 first:before:absolute first:before:-inset-x-2 first:before:inset-y-0 first:before:-z-10 first:before:rounded-md first:before:transition-colors last:pr-0 [&:has([role=checkbox])]:pr-0",
  {
    variants: {
      variant: {
        default: "",
        muted: "text-muted-foreground",
        numeric: "text-muted-foreground text-right tabular-nums",
      },
      grow: {
        true: "w-full max-w-0 truncate",
        false: "",
      },
    },
    defaultVariants: { variant: "default", grow: false },
  }
);

function TableCell({
  className,
  variant,
  grow,
  ...props
}: React.ComponentProps<"td"> & VariantProps<typeof tableCellVariants>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(tableCellVariants({ variant, grow }), className)}
      {...props}
    />
  );
}

function TableRowLinkAnchor({
  className,
  ...props
}: React.ComponentProps<"a">) {
  return (
    <a
      data-slot="table-row-link"
      className={cn(
        "focus-visible:after:ring-ring/50 font-medium outline-none after:absolute after:-inset-x-2 after:inset-y-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset",
        className
      )}
      {...props}
    />
  );
}

const TableRowLink = createLink(TableRowLinkAnchor);

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-xs", className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableRowLink,
  TableCell,
  TableCaption,
};
