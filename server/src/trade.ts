// A token for one service alone: the person's own, which opens the engine, traded at the sign-in
// service for one that opens the other service and nothing else (OAuth's token exchange). It says
// the same person and roles and ends when theirs does. Kept in memory until then.
import { createHash } from "node:crypto";
import { whole } from "./whole";

/** The sign-in service, and this console's own client there. */
export type SignIn = { at: string; client: string; secret: string };
/** The person's token traded for one of another scope. */
export type Trade = (token: string, scope: string) => Promise<string>;

/** The person's session has ended there, so nothing is traded for it. */
export class SignedOut extends Error {}

const TIMEOUT = 5000;
const EARLY = 10_000; // a token that is about to end is not used again, in milliseconds
const KIND = "urn:ietf:params:oauth:";

export function trading({ at, client, secret }: SignIn): Trade {
  const kept = new Map<string, { until: number; token: Promise<string> }>();

  async function ask(token: string, scope: string): Promise<{ token: string; until: number }> {
    const asked = Date.now();
    const answer = await fetch(`${at}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { accept: "application/json" },
      body: new URLSearchParams({
        grant_type: `${KIND}grant-type:token-exchange`,
        subject_token: token,
        subject_token_type: `${KIND}token-type:access_token`,
        client_id: client,
        client_secret: secret,
        scope,
      }),
      redirect: "error", // the secret and the token go to this address and no other
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const said = JSON.parse(await whole(answer)) as {
      access_token?: unknown;
      expires_in?: unknown;
      error?: unknown;
      error_description?: unknown;
    };
    // Keycloak's words when the session is over, or the token is: for this server the same. Any other
    // "invalid_request" is a mistake of ours.
    if (answer.status === 400 && said.error === "invalid_request" && said.error_description === "Invalid token")
      throw new SignedOut("the sign-in has ended");
    if (!answer.ok || typeof said.access_token !== "string" || typeof said.expires_in !== "number")
      throw new Error(`answered ${answer.status} ${typeof said.error === "string" ? said.error : ""}`.trim());
    return { token: said.access_token, until: asked + said.expires_in * 1000 - EARLY };
  }

  return (token, scope) => {
    for (const [key, { until }] of kept) if (until <= Date.now()) kept.delete(key);
    const key = createHash("sha256").update(`${scope} ${token}`).digest("base64url");
    const there = kept.get(key);
    if (there) return there.token;
    // Those who ask while it is being traded wait for the same one; a failure is not kept.
    const traded = ask(token, scope);
    const mine = { until: Infinity, token: traded.then((it) => it.token) };
    kept.set(key, mine);
    traded.then(
      ({ until }) => (mine.until = until),
      () => kept.delete(key),
    );
    return mine.token;
  };
}
