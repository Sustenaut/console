// Starting jobs on an area's own page: a button for each that fits it, or the form of the one the
// address names.
import { Button } from "@sustenaut/ui";
import { runAt } from "./client";
import { StartJob } from "./StartJob";
import type { Values } from "./types";
import type { useJobs } from "./useJobs";
import { only, type Within } from "./words";

export function StartHere({
  offers,
  of,
  every,
  chosen,
  onChoose,
  onGo,
}: {
  /** Which jobs, what is known of each already, and what it is called here if not by its own title.
   *  `fill` is what its form opens with. */
  offers: { id: string; values: Within; title?: string; fill?: Values }[];
  of: ReturnType<typeof useJobs>;
  every: number;
  /** The id of the job whose form is open, "" for none. */
  chosen: string;
  onChoose: (id: string) => void;
  onGo: (to: string) => void;
}) {
  const { client, jobs, runs, answered } = of;
  const there = offers.flatMap(({ id, values, title, fill }) => {
    const job = jobs.it?.jobs.find((j) => j.id === id);
    return job ? [{ ...only(job, values), title: title ?? job.title, fill }] : [];
  });
  const open = there.find((job) => job.id === chosen);
  if (open)
    return (
      <div className="flex flex-col gap-4">
        <StartJob
          key={`${open.id} ${open.fill !== undefined}`}
          job={open}
          fill={open.fill}
          runs={runs.it?.operations}
          client={client}
          every={every}
          seen={answered}
          started={(run) => onGo(runAt(run.id))}
          refused={jobs.again}
        />
        <span>
          <Button onClick={() => onChoose("")}>Not now</Button>
        </span>
      </div>
    );
  if (!there.length) return null;
  return (
    <span className="flex flex-wrap gap-3">
      {there.map((job) => (
        <Button key={job.id} why={job.blocked} onClick={() => onChoose(job.id)}>
          {job.title}
        </Button>
      ))}
    </span>
  );
}
