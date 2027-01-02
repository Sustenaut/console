// The network inside the console: pgraph over the code level the engine reads from cubletgraph-data.
// /network is the top; ?centre=ID shows what is inside one node, and &mode=around what it is linked to.
// The picture and the list below it show the same nodes, so the list answers where a picture can't.
import { type AreaApp, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { Button, Callout, Field, inputClass } from "@sustenaut/ui";
import {
  hasInside,
  Kinds,
  LAYOUTS,
  load,
  panel,
  path as pathOf,
  search,
  view,
  type LayoutName,
  type PGraph,
} from "@sustenaut/pgraph";
import { useEffect, useMemo, useRef, useState } from "react";
import { read, write, type Shown } from "./address";
import { clientOf, type Code } from "./client";
import { Picture } from "./Picture";

/** The button of the view shown stands out, not only to a screen reader. */
const PRESSED = "aria-pressed:border-accent aria-pressed:bg-accent-soft";

/** How many links away from the centre the Connections view reaches. */
const REACH = 2;

type Loaded = { g: PGraph; kinds: Kinds; commit: string };

function Page({ query, onQuery, onGo, service }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  // Kept while the console is open, so coming back shows the network at once while it is read again.
  const code = useFresh(service, "code", client.code);
  return (
    <Reading of={code} what="the network">
      {(it) => <Loading code={it} shown={read(query)} onQuery={onQuery} onGo={onGo} />}
    </Reading>
  );
}

function Loading({
  code: { graph, kinds, commit },
  ...rest
}: {
  code: Code;
  shown: Shown;
  onQuery: (q: string) => void;
  onGo: (to: string) => void;
}) {
  // The same commit is the same files: an answer read again draws nothing anew.
  const loaded = useMemo((): Loaded | { problem: string } => {
    try {
      return { g: load([graph]), kinds: new Kinds([kinds]), commit };
    } catch (e) {
      return { problem: `The graph files can't be read: ${(e as Error).message}` };
    }
  }, [commit]); // eslint-disable-line react-hooks/exhaustive-deps
  if ("problem" in loaded) return <Callout tone="warning">{loaded.problem}</Callout>;
  return <Explorer {...loaded} {...rest} />;
}

function Explorer({
  g,
  kinds,
  commit,
  shown,
  onQuery,
  onGo,
}: Loaded & { shown: Shown; onQuery: (q: string) => void; onGo: (to: string) => void }) {
  const known = !shown.centre || g.hasNode(shown.centre);
  const centre = known ? shown.centre : null;
  const v = useMemo(() => view(g, centre, shown.mode, REACH), [g, centre, shown.mode]);
  const selected = shown.selected && g.hasNode(shown.selected) ? shown.selected : null;
  const go = (to: Partial<Shown>) => onGo(`/network${addressOf({ ...shown, selected: null, mode: "inside", ...to })}`);
  const pick = (key: string | null) => onQuery(write({ ...shown, selected: key }));
  const label = (key: string) => g.getNodeAttribute(key, "label");

  return (
    <div className="flex flex-col gap-4">
      {!known && <Callout tone="warning">There is no node {shown.centre} in the network now.</Callout>}
      <nav aria-label="Where in the network" className="flex flex-wrap items-center gap-1 text-sm">
        <CrumbButton onClick={() => go({ centre: null })} current={!centre}>
          Top
        </CrumbButton>
        {(centre ? pathOf(g, centre) : []).map((key) => (
          <span key={key} className="flex items-center gap-1">
            <span aria-hidden="true">›</span>
            <CrumbButton onClick={() => go({ centre: key })} current={key === centre}>
              {label(key)}
            </CrumbButton>
          </span>
        ))}
      </nav>
      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Show" className="flex gap-2">
          <Button
            className={PRESSED}
            aria-pressed={v.mode === "inside" && !!centre}
            disabled={!centre || !hasInside(g, centre)}
            onClick={() => go({ centre, mode: "inside", layout: shown.layout })}
          >
            Inside
          </Button>
          <Button
            className={PRESSED}
            aria-pressed={v.mode === "around"}
            disabled={!centre}
            onClick={() => go({ centre, mode: "around", layout: shown.layout })}
          >
            Connections
          </Button>
        </div>
        <Field label="Layout">
          <select
            className={inputClass}
            value={shown.layout}
            onChange={(e) => onQuery(write({ ...shown, layout: e.target.value as LayoutName }))}
          >
            {LAYOUTS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Find g={g} onFound={(key) => go({ centre: key, mode: "around", layout: shown.layout })} />
      </div>
      <Picture
        g={g}
        kinds={kinds}
        v={v}
        layout={shown.layout}
        selected={selected}
        onPick={pick}
        onOpen={(key) => go({ centre: key, layout: shown.layout })}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section aria-label="Shown here">
          <h2 className="m-0 mb-2 text-base">
            {v.nodes.length} shown, {v.links.length} links
          </h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {v.nodes.map((n) => (
              <li key={n.key} className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-0 text-left font-semibold text-link"
                  aria-pressed={n.key === selected}
                  onClick={() => pick(n.key)}
                >
                  {n.attrs.label}
                </button>
                <span className="text-sm text-muted">{kinds.kind(n.attrs.layer, n.attrs.kind).label}</span>
                {n.key !== centre && hasInside(g, n.key) && (
                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 text-sm text-link underline"
                    onClick={() => go({ centre: n.key, layout: shown.layout })}
                    aria-label={`Open ${n.attrs.label}`}
                  >
                    open
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
        <Side
          g={g}
          kinds={kinds}
          at={selected ?? centre}
          onGo={(key) => go({ centre: key, mode: "around", layout: shown.layout })}
        />
      </div>
      <p className="m-0 text-sm text-muted">
        Read from cubletgraph-data at {commit.slice(0, 7) || "an unknown commit"}.
      </p>
    </div>
  );
}

const addressOf = (s: Shown) => {
  const q = write(s);
  return q && `?${q}`;
};

function CrumbButton({ onClick, current, children }: { onClick: () => void; current: boolean; children: string }) {
  return (
    <button
      type="button"
      className="cursor-pointer border-0 bg-transparent p-0 text-link aria-[current=page]:font-semibold aria-[current=page]:text-ink"
      aria-current={current ? "page" : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Finding a node by its name, its id or a tag: each found one leads to its connections. */
function Find({ g, onFound }: { g: PGraph; onFound: (key: string) => void }) {
  const [text, setText] = useState("");
  const found = text.trim() ? search(g, text.trim()) : [];
  return (
    <div className="relative flex flex-col">
      <Field label="Find in the network">
        <input type="search" className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {text.trim() && (
        <ul aria-label="Found" className="m-0 flex list-none flex-col gap-1 p-0 pt-2">
          {found.length === 0 && <li className="text-sm text-muted">Nothing is called that.</li>}
          {found.map((key) => (
            <li key={key}>
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent p-0 text-left text-link"
                onClick={() => onFound(key)}
              >
                {g.getNodeAttribute(key, "label")}
              </button>{" "}
              <span className="text-sm break-all text-muted">{key}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** What pgraph's panel says of one node: its kind's sections, its links out and in. Its buttons
 *  name a node each, whose connections they lead to. */
function Side({ g, kinds, at, onGo }: { g: PGraph; kinds: Kinds; at: string | null; onGo: (key: string) => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current!;
    el.replaceChildren(at ? panel(document, g, kinds, at) : document.createTextNode("Pick a node to see it here."));
  }, [g, kinds, at]);
  return (
    <aside
      ref={box}
      aria-label="About the node"
      className="flex flex-col gap-2 rounded-panel border border-rule bg-surface px-5 py-4 text-sm break-words"
      onClick={(e) => {
        const key = (e.target as HTMLElement).closest("button")?.dataset.key;
        if (key) onGo(key);
      }}
    />
  );
}

export const networkApp: AreaApp = {
  crumbs: () => [],
  Page,
};
