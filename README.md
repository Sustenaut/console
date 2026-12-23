# Sustenaut console

console.sustenaut.eu: one place to run the platform from. Every service's actions are behind one
frame, one search and one sign-in, so nobody has to know which site does what, or use a command
line.

**Now:** the frame, the landing page and a page for each area. Each action opens the site that
does the work today, in a new tab. What runs at the convergence engine (an admin window, a freeze)
shows here step by step. The areas move in one at a time; until a service can tell the
console what needs a person, the console says where to look and never that all is clear.

## How it is put together

| Path | What |
|---|---|
| `packages/contract/` | What an area says about itself (`Area`, `Action`), and what the console works out from it for one person (`offered`): the sidebar, the search, the landing page and each area's page all come from that one list. |
| `packages/area-*/` | One package for each area: its name, what can be done there, which roles may, and where. An area imports the contract, `@sustenaut/ui` and React, and never another area or the app; `tests/features/areas.feature` fails when one does. |
| `app/` | The container in the browser: who is signed in, the frame ([`@sustenaut/ui`](https://github.com/Sustenaut/ui)'s `ConsoleFrame`), the addresses and the pages. Dark mode follows the device until the person presses the switch beside the bell; their browser keeps that (`src/theme.ts`). |
| `server/` | `node:http`, no framework, nothing kept: the built page, `GET /api/me` (who the sign-in proxy signed in, and this instance's sites), `GET /api/operations` (what runs) and `/healthz`. |
| `k8s/` | The console behind its own oauth2-proxy. |
| `tests/` | The scenarios (Gherkin, quickpickle on vitest): the console in jsdom against the real server. |

**Roles only decide what is shown.** An action a person may not use says which role it needs. The
service that does the work checks the role itself, every time.

**No address is built in.** An action names a site (`"convergence"`), and the instance gives its
address in `CONSOLE_SITES`, a JSON object of https addresses (`k8s/app.yaml`). An action on a site
the instance does not have is not shown, nor an area with nothing in it.

**What runs is asked of the services,** with the signed-in person's own access token, which each
service checks itself. `CONSOLE_SERVICES` lists the sites that answer `GET /console/operations`
(format `operations/1`, as Sustenaut/convergence-engine's `operations.py` describes); the token goes
to those addresses and no other, follows no redirect, and never reaches the browser. A service
that does not answer as it should is named on the page, and nothing is ever called clear without it.

**To add an action**, add it to its area's list: it is then in the sidebar's area, the search and
the landing page. **To add an area**, copy a `packages/area-*` folder, name it in the root
`package.json` and in `app/src/areas.ts`.

## Working on it

```sh
npm ci
npm test        # types, formatting, the scenarios with coverage (coverage/lcov.info)
npm run build   # dist/server.mjs (one bundled file) and dist/public (page, script, style, fonts)
CONSOLE_SITES='{"convergence": "https://convergence.example.org"}' npm start
```

The server believes the proxy's `X-Forwarded-Email`, `X-Forwarded-Groups` and
`X-Forwarded-Access-Token`, and without them says
nobody is signed in; to see the console signed in on your own machine, put anything that adds the
three headers in front of it.

## Deploying

`.github/workflows/deploy.yml` builds `ghcr.io/sustenaut/console` (public: no key in it) on each
merge to main once CI has passed, and applies `k8s/` to namespace `console` on the Sustenaut k3s
server once `DEPLOY_CONSOLE` is on. pubrules.json's `deploy` block lists what that waits for, and
the deploy walk makes it:

- the address, in Sustenaut/shared-infra's `pubrules.json` (hosting sites);
- the sign-in client `console` in the team realm (Sustenaut/auth's `realm/team.json`), whose secret
  auth's walk generates;
- the cookie secret, and the network policy that lets only the proxy reach the console.
