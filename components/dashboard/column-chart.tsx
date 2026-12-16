"use client";

import { useState } from "react";
import { niceTicks } from "@/lib/dashboard/periods";
import { formatSen } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ChartSeries = { key: string; label: string; colour: string; currentColour?: string };
export type ChartGroup = { label: string; title: string; current?: boolean; values: Record<string, number> };

/** "RM 10k" on the top tick, "7.5k" below, like the design. Values are in sen. */
function tickLabel(sen: number, top: boolean) {
  const rm = sen / 100;
  const text = rm >= 1000 ? `${Number((rm / 1000).toFixed(1))}k` : String(Math.round(rm));
  return top ? `RM ${text}` : text;
}

/**
 * Columns from one baseline, one or more series per group (dataviz mark specs:
 * <= 24px thick, 4px rounded data-end, 2px gap between touching bars, hairline grid).
 * Every value is also in the table view below the chart, so the tooltip never gates data.
 */
export function ColumnChart({
  groups,
  series,
  caption,
}: {
  groups: ChartGroup[];
  series: ChartSeries[];
  caption: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...groups.flatMap((g) => series.map((s) => g.values[s.key] ?? 0)));
  const { max: top, ticks } = niceTicks(max);
  const describe = (g: ChartGroup) =>
    `${g.title}: ${series.map((s) => `${s.label} ${formatSen(g.values[s.key] ?? 0)}`).join(", ")}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-50 pl-14" onMouseLeave={() => setActive(null)}>
        {/* Gridlines and y-axis ticks */}
        {ticks.map((t, i) => (
          <div
            key={t}
            className="absolute right-0 left-14 border-t border-border"
            style={{ bottom: `${(t / top) * 100}%` }}
            aria-hidden
          >
            <span className="absolute -top-2.5 -left-14 w-12 text-right text-small text-muted-foreground">
              {tickLabel(t, i === ticks.length - 1)}
            </span>
          </div>
        ))}

        <div className="relative flex h-full items-end">
          {groups.map((g, i) => (
            <div
              key={g.label + i}
              tabIndex={0}
              role="img"
              aria-label={describe(g)}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="group flex h-full flex-1 items-end justify-center gap-0.5 rounded-sm outline-none focus-visible:bg-surface"
            >
              {series.map((s) => {
                const value = g.values[s.key] ?? 0;
                return (
                  <div
                    key={s.key}
                    className={cn(
                      "w-full max-w-4.5 rounded-t transition-opacity",
                      active !== null && active !== i && "opacity-50",
                    )}
                    style={{
                      height: `${(value / top) * 100}%`,
                      backgroundColor: g.current && s.currentColour ? s.currentColour : s.colour,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {active !== null && (
          <div
            role="presentation"
            className="pointer-events-none absolute top-0 z-10 min-w-36 -translate-x-1/2 rounded-md border bg-popover p-3 shadow-m"
            style={{ left: `calc(3.5rem + (100% - 3.5rem) * ${(active + 0.5) / groups.length})` }}
          >
            <p className="mb-1 text-small text-muted-foreground">{groups[active].title}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: s.colour }} aria-hidden />
                <span className="font-mono font-bold">{formatSen(groups[active].values[s.key] ?? 0)}</span>
                <span className="text-small text-muted-foreground">{s.label}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      {/* X-axis labels */}
      <div className="flex pl-14" aria-hidden>
        {groups.map((g, i) => (
          <span
            key={g.label + i}
            className={cn("flex-1 text-center text-small", g.current ? "font-bold text-foreground" : "text-muted-foreground")}
          >
            {g.label}
          </span>
        ))}
      </div>

      <details className="text-small">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-1 pr-4 font-normal">Period</th>
              {series.map((s) => (
                <th key={s.key} scope="col" className="py-1 text-right font-normal">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g, i) => (
              <tr key={g.label + i} className="border-b last:border-0">
                <th scope="row" className="py-1 pr-4 font-normal">{g.title}</th>
                {series.map((s) => (
                  <td key={s.key} className="py-1 text-right font-mono tabular-nums">
                    {formatSen(g.values[s.key] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
