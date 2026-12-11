// Source (private repo): frontend/components/patterns/metric.tsx
// What: the KPI primitive used for numbers with a trend delta.
// Why it's interesting: RTL-aware arrows, tabular numerals, and color that follows meaning, not direction.

import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export type MetricDelta = {
  /** Already formatted for the locale, e.g. "+12%". */
  value: string;
  direction: "up" | "down" | "flat";
  /** Whether this direction is good news; colors follow it, not the arrow. */
  positive?: boolean;
  /** Accessible wording, e.g. "12% more than last week". */
  label?: string;
};

/**
 * One number with its label: label, value (text-metric, tabular numerals) and
 * an optional delta or hint. Use it for KPIs instead of ad-hoc markup.
 */
export function Metric({
  label,
  value,
  hint,
  delta,
  icon,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  delta?: MetricDelta;
  icon?: ReactNode;
  className?: string;
}) {
  const Arrow =
    delta?.direction === "up"
      ? ArrowUpRight
      : delta?.direction === "down"
        ? ArrowDownRight
        : Minus;
  return (
    <div data-slot="metric" className={cn("min-w-0 space-y-1", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-caption font-medium text-muted-foreground">
          {label}
        </span>
        {icon ? (
          <span aria-hidden className="text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
      </div>
      <div className="text-metric tabular-nums text-foreground">{value}</div>
      {delta || hint ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
          {delta ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium tabular-nums",
                delta.positive === undefined
                  ? "text-muted-foreground"
                  : delta.positive
                    ? "text-status-success-foreground"
                    : "text-status-danger-foreground",
              )}
            >
              <Arrow aria-hidden className="size-3.5 rtl:-scale-x-100" />
              <span>{delta.value}</span>
              {delta.label ? (
                <span className="sr-only">{delta.label}</span>
              ) : null}
            </span>
          ) : null}
          {hint ? <span className="text-muted-foreground">{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
