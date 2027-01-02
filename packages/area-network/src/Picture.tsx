// The drawing of one view: pgraph's sigma.js canvas with each node's icon laid over it. sigma needs
// WebGL, so it is loaded only when a picture is shown, and a page without WebGL keeps the list.
import { layout, legend, styles, type Kinds, type LayoutName, type PGraph, type View } from "@sustenaut/pgraph";
import { Callout } from "@sustenaut/ui";
import { useEffect, useMemo, useRef, useState } from "react";

type Drawing = import("@sustenaut/pgraph/draw").Drawing;

const colour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

/** Changes each time the page's colours may have: the dark mode switch sets `data-theme` on the
 *  page, and the device's own setting counts until it is pressed. */
function useTheme() {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const again = () => setTurn((n) => n + 1);
    const watch = new MutationObserver(again);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const device = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
    device?.addEventListener("change", again);
    return () => {
      watch.disconnect();
      device?.removeEventListener("change", again);
    };
  }, []);
  return turn;
}

export function Picture({
  g,
  kinds,
  v,
  layout: name,
  selected,
  onPick,
  onOpen,
}: {
  g: PGraph;
  kinds: Kinds;
  v: View;
  layout: LayoutName;
  selected: string | null;
  onPick: (key: string | null) => void;
  onOpen: (key: string) => void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const drawing = useRef<Drawing | null>(null);
  const [problem, setProblem] = useState<string>();
  const look = useMemo(() => styles(g, kinds, v), [g, kinds, v]);
  // The names are drawn in the page's ink, so a change of theme draws the picture again.
  const theme = useTheme();
  // The handlers change with each address; the drawing keeps calling the latest.
  const latest = useRef({ onPick, onOpen, selected });
  latest.current = { onPick, onOpen, selected };

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { draw } = await import("@sustenaut/pgraph/draw");
        if (!live) return;
        const d = draw(canvas.current!, icons.current!, v, layout(name, v), look, {
          ink: colour("ink") || "#222",
          line: colour("rule") || "#ccc",
          accent: colour("accent") || "#3b82c4",
        });
        d.on("pick", (key) => latest.current.onPick(key));
        d.on("open", (key) => key && latest.current.onOpen(key));
        d.select(latest.current.selected);
        drawing.current = d;
        setProblem(undefined);
      } catch (e) {
        setProblem(`The picture can't be drawn here (${(e as Error).message}); the list below shows the same.`);
      }
    })();
    return () => {
      live = false;
      drawing.current?.kill();
      drawing.current = null;
    };
  }, [v, name, look, theme]);

  useEffect(() => drawing.current?.select(selected), [selected]);

  return (
    <figure className="m-0 flex flex-col gap-2">
      {problem && <Callout tone="warning">{problem}</Callout>}
      <div className="relative h-[32rem] overflow-hidden rounded-panel border border-rule bg-surface">
        <div ref={canvas} className="absolute inset-0" aria-hidden="true" />
        <div ref={icons} className="pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>
      <figcaption className="flex flex-wrap gap-3 text-sm text-muted">
        {legend(look.nodes).map(({ kind }) => (
          <span key={kind}>{kind}</span>
        ))}
        <span>Click a node to see it; double-click one to open it.</span>
      </figcaption>
    </figure>
  );
}
