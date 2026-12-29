// What a rule measured around one signal: a line against where the rule says that something is wrong,
// with the time it was wrong shaded. The value under the pointer is said, and all of them are a table.
import { day } from "@console/jobs";
import { Disclosure } from "@sustenaut/ui";
import { useState, type PointerEvent } from "react";
import type { Signal, Trend } from "./client";

const [WIDTH, HEIGHT, LEFT, RIGHT, TOP, BOTTOM] = [720, 220, 8, 8, 8, 8];
const said = (value: number) => value.toLocaleString("en-GB", { maximumFractionDigits: 2 });

export function Chart({ of: { label, threshold, since, until, points }, signal }: { of: Trend; signal: Signal }) {
  const [at, setAt] = useState<number>();
  if (!points.length) return <p className="m-0 text-sm text-muted">Nothing was measured around it.</p>;
  const [from, to] = [Date.parse(since), Date.parse(until)];
  /** An hour alone, or its day too on a chart where hours come again. */
  const clock = (at: string) =>
    to - from > 24 * 3600_000 ? day(at) : new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const highest = Math.max(...points.map((p) => p.value));
  const top = Math.max(threshold, highest) * 1.1 || 1;
  const x = (time: string | number) =>
    LEFT + ((WIDTH - LEFT - RIGHT) * (new Date(time).getTime() - from)) / Math.max(1, to - from);
  const y = (value: number) => HEIGHT - BOTTOM - ((HEIGHT - TOP - BOTTOM) * value) / top;
  const [began, ended] = [x(signal.started), x(signal.ended ?? until)];
  const limit = y(threshold);
  const point = at === undefined ? undefined : points[at];
  /** The point nearest the pointer, wherever on the chart that is. */
  const follow = (e: PointerEvent<SVGSVGElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const here = ((e.clientX - left) / (width || 1)) * WIDTH;
    setAt(
      points.reduce((best, p, i) => (Math.abs(x(p.at) - here) < Math.abs(x(points[best].at) - here) ? i : best), 0),
    );
  };
  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption className="flex flex-wrap justify-between gap-x-4 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-muted" aria-live="off">
          {point ? `${clock(point.at)}: ${said(point.value)}` : `Highest: ${said(highest)}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full text-muted"
        role="img"
        aria-label={`${label}, against ${said(threshold)}`}
        onPointerMove={follow}
        onPointerLeave={() => setAt(undefined)}
      >
        <rect
          x={began}
          y={TOP}
          width={Math.max(2, ended - began)}
          height={HEIGHT - TOP - BOTTOM}
          className="fill-bad-soft"
        />
        <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(0)} y2={y(0)} className="stroke-rule-strong" />
        <line
          x1={LEFT}
          x2={WIDTH - RIGHT}
          y1={limit}
          y2={limit}
          className="stroke-bad"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={points.map((p) => `${x(p.at).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")}
          className="fill-none stroke-primary"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        {points.length === 1 && <circle cx={x(points[0].at)} cy={y(points[0].value)} r={4} className="fill-primary" />}
        {point && (
          <g>
            <line x1={x(point.at)} x2={x(point.at)} y1={TOP} y2={y(0)} className="stroke-rule-strong" />
            <circle
              cx={x(point.at)}
              cy={y(point.value)}
              r={5}
              className="fill-primary stroke-surface"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>
      {/* Beside the drawing and not in it, so that a phone doesn't shrink them. */}
      <span className="flex justify-between text-xs text-muted">
        <span>{clock(since)}</span>
        <span>{clock(until)}</span>
      </span>
      <p className="m-0 text-sm text-muted">
        {`Above ${said(threshold)}, the dashed line, the rule finds something wrong. It was wrong in the shaded time.`}
      </p>
      <Disclosure summary="The numbers">
        <table className="text-sm">
          <thead>
            <tr>
              <th className="pr-6 text-left">Time</th>
              <th className="text-right">{label}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.at}>
                <td className="pr-6">{clock(p.at)}</td>
                <td className="text-right">{said(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </figure>
  );
}
