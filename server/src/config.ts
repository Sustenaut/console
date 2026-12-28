// What the server needs, from its environment (k8s/app.yaml). One is a secret: its client's at the
// sign-in service, which oauth2-proxy in front of it has too, for the tokens it trades (trade.ts).
import type { SignIn } from "./trade";

export type Config = {
  port: number;
  /** The addresses of the sites this instance has, by the names the areas use for them. */
  sites: Record<string, string>;
  /** The sites that say what runs there (GET /console/operations), by the same names. */
  services: Record<string, string>;
  /** The sites that take a token of their own, with the scope that gives it. Only their area's pages
   *  ask them anything. */
  traded: Record<string, { at: string; scope: string }>;
  /** Where tokens are traded; there whenever `traded` names a site. */
  signIn?: SignIn;
  /** Where the built page, script, style and fonts are. */
  publicDir: string;
};

/** CONSOLE_SITES: a JSON object of https addresses. Anything else stops the server, so a
 *  mistyped address is a failed rollout and never a broken or unsafe link. */
function sitesFrom(text: string | undefined): Record<string, string> {
  if (!text) throw new Error("console: CONSOLE_SITES is not set");
  let given: unknown;
  try {
    given = JSON.parse(text);
  } catch {
    throw new Error("console: CONSOLE_SITES is not JSON");
  }
  if (typeof given !== "object" || given === null || Array.isArray(given))
    throw new Error("console: CONSOLE_SITES must be an object of addresses");
  return Object.fromEntries(
    Object.entries(given).map(([name, address]) => {
      const url = typeof address === "string" && URL.canParse(address) ? new URL(address) : undefined;
      if (url?.protocol !== "https:") throw new Error(`console: CONSOLE_SITES: ${name} must be an https address`);
      return [name, url.origin];
    }),
  );
}

/** CONSOLE_SERVICES: a JSON list of names from CONSOLE_SITES. The person's token is sent to these
 *  addresses and to no other, so a name that is not a site stops the server. */
function servicesFrom(text: string | undefined, sites: Record<string, string>): Record<string, string> {
  let given: unknown;
  try {
    given = JSON.parse(text || "[]");
  } catch {
    throw new Error("console: CONSOLE_SERVICES is not JSON");
  }
  if (!Array.isArray(given)) throw new Error("console: CONSOLE_SERVICES must be a list of names");
  return Object.fromEntries(
    given.map((name) => {
      if (!Object.hasOwn(sites, name)) throw new Error(`console: CONSOLE_SERVICES: ${name} is not in CONSOLE_SITES`);
      return [name, sites[name]];
    }),
  );
}

/** CONSOLE_TRADED: a JSON object of scopes, by names from CONSOLE_SITES. */
function tradedFrom(text: string | undefined, sites: Record<string, string>): Config["traded"] {
  let given: unknown;
  try {
    given = JSON.parse(text || "{}");
  } catch {
    throw new Error("console: CONSOLE_TRADED is not JSON");
  }
  if (typeof given !== "object" || given === null || Array.isArray(given))
    throw new Error("console: CONSOLE_TRADED must be an object of scopes");
  return Object.fromEntries(
    Object.entries(given).map(([name, scope]) => {
      if (!Object.hasOwn(sites, name)) throw new Error(`console: CONSOLE_TRADED: ${name} is not in CONSOLE_SITES`);
      if (typeof scope !== "string" || !/^[\w-]+$/.test(scope))
        throw new Error(`console: CONSOLE_TRADED: ${name} must be one scope's name`);
      return [name, { at: sites[name], scope }];
    }),
  );
}

/** CONSOLE_SIGN_IN, an https address, with CONSOLE_CLIENT_ID and CONSOLE_CLIENT_SECRET. */
function signInFrom(env: NodeJS.ProcessEnv): SignIn {
  const { CONSOLE_SIGN_IN: at = "", CONSOLE_CLIENT_ID: client, CONSOLE_CLIENT_SECRET: secret } = env;
  if (!URL.canParse(at) || new URL(at).protocol !== "https:")
    throw new Error("console: CONSOLE_SIGN_IN must be an https address, to trade tokens at");
  if (!client || !secret) throw new Error("console: trading tokens needs CONSOLE_CLIENT_ID and CONSOLE_CLIENT_SECRET");
  return { at: at.replace(/\/$/, ""), client, secret };
}

export function fromEnv(env: NodeJS.ProcessEnv, publicDir: string): Config {
  const sites = sitesFrom(env.CONSOLE_SITES);
  const traded = tradedFrom(env.CONSOLE_TRADED, sites);
  return {
    port: Number(env.PORT ?? 8080),
    sites,
    services: servicesFrom(env.CONSOLE_SERVICES, sites),
    traded,
    signIn: Object.keys(traded).length ? signInFrom(env) : undefined,
    publicDir,
  };
}
