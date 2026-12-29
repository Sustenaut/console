// /releases/return: where GitHub sends a person back to who approves a wave here. No page is drawn
// at the address GitHub makes, which carries its code and names GitHub's own sign-in: Chrome once
// took that for phishing. What the page needs goes on in the fragment, which no log and no list of
// bad addresses sees.
export const RETURN = "/releases/return";

const PAGE = "/releases/approval";
const SOUND = /^[\w.~-]{1,512}$/;

/** Where the person is led: always a page of this console, whatever the address asked for said. */
export function returned(query: string): string {
  const asked = new URLSearchParams(query);
  const said = Object.fromEntries(["error", "code", "state"].map((name) => [name, asked.getAll(name)]));
  if (!Object.values(said).some((values) => values.length)) return "/releases";
  const wanted = said.error.length ? ["error"] : ["code", "state"];
  const sound = wanted.every((name) => said[name].length === 1 && SOUND.test(said[name][0]));
  const on = sound ? wanted.map((name) => [name, said[name][0]]) : [["error", "unreadable"]];
  return `${PAGE}#${new URLSearchParams(on)}`;
}
