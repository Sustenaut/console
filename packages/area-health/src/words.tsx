// How the Health pages say what observability answers.
import { day, local } from "@console/jobs";
import { Callout, OutLink, Tag, type Tone } from "@sustenaut/ui";
import type { Known, Severity, Signal, Slack } from "./client";

const SAID: Record<Severity, [string, Tone]> = {
  critical: ["Critical", "danger"],
  warning: ["Warning", "warning"],
  info: ["Good to know", "neutral"],
};
export const Severe = ({ of }: { of: Severity }) => <Tag tone={SAID[of][1]}>{SAID[of][0]}</Tag>;

const LISTS = { and: new Intl.ListFormat("en-GB"), or: new Intl.ListFormat("en-GB", { type: "disjunction" }) };
/** Several titles or names in one line. */
export const all = (titles: string[], by: keyof typeof LISTS = "and") => LISTS[by].format([...new Set(titles)]);

/** What a list's row looks like: the whole of it leads somewhere. */
export const row =
  "relative flex flex-col gap-1 rounded-panel border border-rule bg-surface px-5 py-4 hover:outline-2 hover:outline-accent";

export const lasted = (from: string, to: string) => long((Date.parse(to) - Date.parse(from)) / 1000);
/** So many seconds, as a person says it. */
export function long(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${Math.round(minutes / 1440)} days`;
}

/** What Slack was told of something that happened then, in a few words; nothing when nobody knows. */
export function told(slack: Slack, happened: string): string {
  if (slack.state === "told") return `Slack was told ${lasted(happened, slack.at)} later`;
  return { left_out: "not one for Slack", not_told: "Slack has not been told", unknown: "" }[slack.state];
}

/** Who was told of a problem that is open. */
export function Told({ of: { slack, phone } }: { of: Signal }) {
  const { began } = slack;
  const said =
    began.state === "told"
      ? `Slack, ${day(began.at)}.`
      : {
          left_out: "Nobody in Slack: the notifier is set not to post this.",
          not_told: "Slack has not been told.",
          unknown: "It is not known whether Slack was.",
        }[began.state];
  return (
    <p className="m-0">
      <strong>Who was told: </strong>
      {said}
      {phone &&
        " Cloud Monitoring pages through iLert for most incidents like this, but for a few senders it is set not to. Whether anyone was reached is not known here."}
    </p>
  );
}

/** What can't be known now, a line each. */
export function missing({ sure, unanswered, ran, lately, failed }: Known, watching = false): string[] {
  const out: string[] = [];
  if (unanswered.includes("bigquery"))
    out.push("BigQuery didn't answer. Only what began in the last few minutes is here.");
  if (unanswered.includes("storage"))
    out.push("Storage didn't answer. What began in the last few minutes is missing, and so is whether the rules ran.");
  else if (!ran) out.push("The rules have not said yet that they ran.");
  else if (!lately) out.push(`The rules last ran ${day(ran)}. Nothing was checked since.`);
  for (const { rule, summary, since, why } of failed)
    out.push(
      `The rule ${rule} can't run since ${day(since)}, so this is not watched: ${summary || "what it finds."} (${why})`,
    );
  // Not sure, and none of these: observability says no more on a page of one service.
  if (watching || (!sure && !out.length)) out.push("Something is wrong with the watching itself.");
  return out;
}

/** Why the page may not say everything; nothing when it does. */
export const Unsure = ({ lines, empty }: { lines: string[]; empty: boolean }) =>
  lines.length > 0 && (
    <Callout tone="warning" details={lines}>
      {empty ? "No problem is known, but there may be one:" : "There may be more than is shown here:"}
    </Callout>
  );

/** What only says again what the page has already, or means nothing to a reader. */
const LEFT_OUT = new Set(["project", "sender_prefix", "thresholds", "incident_id", "policy_name", "kind", "severity"]);
const label = (name: string) => {
  const words = name.replaceAll("_", " ").replace(/ ms$/, ", ms");
  return words[0].toUpperCase() + words.slice(1);
};

/** What the rule found, a line each. */
export function Evidence({ of }: { of: Signal }) {
  const rows = Object.entries(of.evidence).filter(([name, value]) => !LEFT_OUT.has(name) && typeof value !== "object");
  if (!rows.length) return null;
  return (
    <dl aria-label="Evidence" className="m-0 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
      {rows.map(([name, value]) => {
        const said = String(value);
        return (
          <div key={name} className="contents">
            <dt className="text-muted">{label(name)}</dt>
            <dd className="m-0 min-w-0 break-words">
              {/^https:\/\/\S+$/.test(said) ? <OutLink href={said}>{said}</OutLink> : local(said)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
