// What the server needs, from its environment (k8s/app.yaml). None of it is a secret: the
// sign-in's secrets are oauth2-proxy's, in front of it.
export type Config = {
  port: number;
  /** The addresses of the sites this instance has, by the names the areas use for them. */
  sites: Record<string, string>;
  /** The sites that say what runs there (GET /console/operations), by the same names. */
  services: Record<string, string>;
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

export function fromEnv(env: NodeJS.ProcessEnv, publicDir: string): Config {
  const sites = sitesFrom(env.CONSOLE_SITES);
  return { port: Number(env.PORT ?? 8080), sites, services: servicesFrom(env.CONSOLE_SERVICES, sites), publicDir };
}
