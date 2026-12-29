import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

const itemVariants = cva(
  "relative flex scroll-mt-4 items-start justify-between gap-4 py-2 pl-6 text-sm",
  {
    variants: {
      highlighted: { true: "bg-muted" },
    },
  }
);

const markerVariants = cva(
  "absolute top-4.5 -left-px -translate-x-1/2 -translate-y-1/2 rounded-full",
  {
    variants: {
      variant: {
        default: "bg-primary size-2",
        outline: "border-muted-foreground bg-background size-2 border-2",
        small: "bg-muted-foreground size-1",
        custom: "bg-background py-1",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export function Timeline(props: ComponentProps<"ol">) {
  return <ol className="border-border ml-2 grid border-l" {...props} />;
}

export function TimelineItem({
  id,
  variant,
  highlighted,
  marker,
  time,
  children,
}: VariantProps<typeof itemVariants> &
  Pick<VariantProps<typeof markerVariants>, "variant"> & {
    id?: string;
    marker?: ReactNode;
    time?: ReactNode;
    children: ReactNode;
  }) {
  return (
    <li id={id} className={itemVariants({ highlighted })}>
      <span
        aria-hidden="true"
        className={markerVariants({ variant: marker ? "custom" : variant })}
      >
        {marker}
      </span>
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2">{children}</div>
      <span className="leading-5">{time}</span>
    </li>
  );
}

export function TimelineLabel(props: ComponentProps<"span">) {
  return <span className="font-medium" {...props} />;
}

export function TimelineQuote(props: ComponentProps<"blockquote">) {
  return (
    <blockquote
      className="text-muted-foreground border-border line-clamp-3 border-l-2 pl-2 whitespace-pre-line"
      {...props}
    />
  );
}
