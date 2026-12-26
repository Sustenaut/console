// The runs of a job that have not ended, each with a link to its own page, and to GitHub when it
// runs there.
import { OutLink } from "@sustenaut/ui";
import { runAt } from "./client";
import type { Run } from "./types";
import { going, local, onGitHub } from "./words";

export function Going({ job, runs = [] }: { job: string; runs?: Run[] }) {
  const now = runs.filter((r) => (r.action === job || r.begun_by?.action === job) && going(r));
  if (now.length === 0) return null;
  return (
    <ul aria-label="Going now" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
      {now.map((r) => (
        <li key={r.id}>
          Going now:{" "}
          <a href={runAt(r.id)} className="font-semibold text-link">
            {r.title}
          </a>
          . {local(r.step)}
          {onGitHub(r) && (
            <>
              . <OutLink href={r.journal}>See it on GitHub</OutLink>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
