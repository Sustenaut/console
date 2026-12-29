// What a question goes through one after the other: each tier's packages with what changes in them.
import { Tag } from "@sustenaut/ui";
import type { Tier } from "./types";

const SIZES = { breaking: "Breaking", new: "New features", fix: "Fixes" };

/** It scrolls by itself: the dialog around it opens with its button in sight, below the list. */
export function Tiers({ of }: { of: Tier[] }) {
  return (
    <div
      role="region"
      aria-label="What goes"
      tabIndex={0}
      className="max-h-[50vh] overflow-y-auto rounded-control border border-rule px-4 py-3"
    >
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {of.map((tier, n) => (
          <li key={n}>
            {of.length > 1 && <strong>Tier {n + 1}</strong>}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {tier.map((p) => (
                <li key={p.name}>
                  <span className="flex flex-wrap items-center gap-x-3">
                    <span className="font-semibold">{p.name}</span>
                    <Tag tone={p.size === "breaking" ? "danger" : "neutral"}>{SIZES[p.size]}</Tag>
                    <span className="text-sm text-muted">{p.version ? `now ${p.version}` : "Not released yet"}</span>
                  </span>
                  {/* What breaks something is read without a press. */}
                  <details open={p.size === "breaking"} className="text-sm">
                    <summary>
                      {p.changes.length} change{p.changes.length === 1 ? "" : "s"}
                    </summary>
                    <ul className="m-0 pl-5">
                      {p.changes.map((c, at) => (
                        <li key={at} className="break-words">
                          {c.category}: {c.change.replaceAll("`", "")}
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
