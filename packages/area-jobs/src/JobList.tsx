// The Start tab's list: every job a person can start now. The engine says what there is, so a new
// job needs no change here.
import { Going, When, type Job, type Run } from "@console/jobs";
import { Button, Field, FilterBar, LaunchTile, Tag, inputClass } from "@sustenaut/ui";

const found = (job: Job, said: string) =>
  said
    .toLowerCase()
    .split(/\s+/)
    .every((word) => [job.title, job.help, ...job.words].join(" ").toLowerCase().includes(word));

export function JobList({
  jobs,
  runs,
  said,
  onSay,
  onOpen,
}: {
  jobs: Job[];
  /** Undefined until they are read. */
  runs?: Run[];
  /** What the list is filtered by. */
  said: string;
  onSay: (said: string) => void;
  onOpen: (job: string) => void;
}) {
  const shown = jobs.filter((job) => found(job, said));
  return (
    <>
      <FilterBar label="Filter the jobs">
        <Field label="Find a job">
          <input type="search" className={inputClass} value={said} onChange={(e) => onSay(e.target.value)} />
        </Field>
      </FilterBar>
      {shown.length === 0 && (
        <p className="m-0">{jobs.length ? "No job is called that." : "There is no job to start."}</p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">
        {shown.map((job) => (
          <LaunchTile
            key={job.id}
            title={job.title}
            description={job.help}
            detail={
              <span className="flex flex-col gap-1">
                {job.care === "danger" && (
                  <span>
                    <Tag tone="warning">take care</Tag>
                  </span>
                )}
                <When job={job} />
                <Going job={job.id} runs={runs} />
              </span>
            }
            action={
              <span>
                <Button why={job.blocked} onClick={() => onOpen(job.id)}>
                  {job.title}
                </Button>
              </span>
            }
          />
        ))}
      </div>
    </>
  );
}
