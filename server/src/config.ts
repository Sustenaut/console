// What the server needs, from its environment (k8s/app.yaml). None of it is a secret: the
// sign-in's secrets are oauth2-proxy's, in front of it.
export type Config = {
  port: number;
  /** The addresses of the sites this instance has, by the names the areas use for them. */
  sites: Record<string, string>;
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

export function fromEnv(env: NodeJS.ProcessEnv, publicDir: string): Config {
  return { port: Number(env.PORT ?? 8080), sites: sitesFrom(env.CONSOLE_SITES), publicDir };
}
