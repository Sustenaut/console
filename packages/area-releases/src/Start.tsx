// Starting one of the area's jobs on its own pages: a button for each, or the form of the one the
// address names.
import { StartJob, only, runAt, type Job, type Values, type useJobs } from "@console/jobs";
import { Button } from "@sustenaut/ui";

export function Start({
  offers,
  of,
  every,
  chosen,
  onChoose,
  onGo,
}: {
  /** Which jobs, and what is known of each already. */
  offers: { id: string; values: Values }[];
  of: ReturnType<typeof useJobs>;
  every: number;
  /** The id of the job whose form is open, "" for none. */
  chosen: string;
  onChoose: (id: string) => void;
  onGo: (to: string) => void;
}) {
  const { client, jobs, runs, answered } = of;
  const there = offers.flatMap(({ id, values }) => {
    const job = jobs.it?.jobs.find((j) => j.id === id);
    return job ? [only(job, values)] : [];
  });
  const open: Job | undefined = there.find((job) => job.id === chosen);
  if (open)
    return (
      <div className="flex flex-col gap-4">
        <StartJob
          key={open.id}
          job={open}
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
