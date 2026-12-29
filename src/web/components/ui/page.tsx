import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

const pageVariants = cva("mx-auto flex w-full flex-1 flex-col gap-6", {
  variants: {
    width: { wide: "max-w-6xl", narrow: "max-w-3xl" },
  },
  defaultVariants: { width: "narrow" },
});

export function Page({
  className,
  width,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof pageVariants>) {
  return (
    <div
      data-slot="page"
      className={cn(pageVariants({ width, className }))}
      {...props}
    />
  );
}

export function PageHeader({
  title,
  icon,
  badge,
  description,
  children,
}: {
  title: string;
  icon?: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex min-h-8 items-start justify-between gap-4 max-md:flex-wrap">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="flex min-h-8 items-center gap-2 text-xl font-semibold tracking-tight text-balance">
            {icon}
            {title}
          </h1>
          {badge}
        </div>
        {description && <PageDescription>{description}</PageDescription>}
      </div>
      {children && (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      )}
    </header>
  );
}

function PageDescription({ children }: { children: ReactNode }) {
  return (
    <div className="text-muted-foreground text-sm text-pretty">{children}</div>
  );
}

export function PageSection({
  title,
  count,
  description,
  action,
  children,
}: {
  title: string;
  count?: number;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4">
      <header className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-semibold">{title}</h2>
            {count !== undefined && (
              <span className="text-muted-foreground text-xs tabular-nums">
                {count}
              </span>
            )}
          </div>
          {description && (
            <p className="text-muted-foreground text-xs">{description}</p>
          )}
        </div>
        <div className="text-xs">{action}</div>
      </header>
      {children}
    </section>
  );
}
