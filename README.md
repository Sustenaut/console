# Sustenaut console

console.sustenaut.eu: one place to run the platform from. Every service's actions are behind one
frame, one search and one sign-in, so nobody has to know which site does what, or use a command
line.

**Now:** the frame, the landing page and a page for each area. **Access** and
**Jobs** are drawn here, from what the convergence engine keeps. Jobs lists everything a person can
start and every run, whatever it is: the engine says what each job asks, so a new one needs no change
here. The other areas' actions open the site that does the work today, in a new tab, until each moves
in. What runs at the convergence engine shows here step by step. Until a service can tell the
console what needs a person, the console says where to look and never that all is clear.

## How it is put together

| Path | What |
|---|---|
| `packages/frame/` | `@sustenaut/frame`: what this console shares with any other app of ours, to move to a repository of its own ([its README](packages/frame/README.md)). What an area says about itself and what is worked out from it for one person, the frame around every page, and the server with the checks that keep a person safe. It imports nothing of the console. |
| `packages/contract/` | What the console's own areas say and are given besides, as another service does their work: that service, its jobs, and what runs there. Areas import this, and never the frame. |
| `packages/jobs/` | A service's jobs and their runs, as every area draws them: starting one, its plan, its steps and what may be done with it. An area is a filter over these. |
| `packages/area-*/` | One package for each area: its name, what can be done there, which roles may, and where; and, once it has moved in, its pages (`area-access/src/app.tsx`). An area imports the contract, `packages/jobs`, `@sustenaut/ui`, React and, for the Network, [`@sustenaut/pgraph`](https://github.com/Sustenaut/pgraph), and never another area or the app; `tests/features/areas.feature` fails when one does. |
| `app/` | The console in the browser, as an app of the frame: its name, how its people sign in and out, its areas with what their pages are given, and what runs at the services (`src/work.tsx`). |
| `server/` | `node:http`, no framework, nothing kept but the tokens it traded: the built page, `GET /api/me` (who the sign-in proxy signed in, and this instance's sites), `GET /api/operations` (what runs), `/api/<area>/…` (what an area's own pages ask of its service) and `/healthz`. |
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

**An area's own pages** ask their service through this server: `/api/access/…` goes on to
`/console/access/…` at the site the area names as its `service`, with the person's token, and to no
other path. A service named in `CONSOLE_TRADED`, a JSON object of scopes, takes a token of its own:
the server trades the person's at the sign-in service (`CONSOLE_SIGN_IN`, as `CONSOLE_CLIENT_ID`
with `CONSOLE_CLIENT_SECRET`) for one that opens that service and nothing else, and uses it until ten
seconds before it ends (`server/src/trade.ts`). A change must come from the console's own page (its `Origin`) and be JSON; the service
decides whether the person may make it. The console gives the frame, the heading, the breadcrumbs and
the address; the app draws the rest and knows nothing of its neighbours.

**Start releases everything that is due.** The engine's job `wave.start` is asked first: its question
holds every package tier by tier (`tiers`), which the dialog lists with their changes, those that break
something open. Its start answers `go` where the person can approve here: the browser goes on to GitHub
at once, and that one approval covers every tier. An engine without that job numbers waves, not tiers.

**A release wave is approved here as the person themselves.** The engine answers the press with
GitHub's address, which is the only one a press opens; GitHub asks them to authorise "Sustenaut
console approvals" and sends them back to `/releases/return`. The server draws no page there: it leads
them on to `/releases/approval` with GitHub's code in the fragment and nothing else GitHub added
(`server/src/returned.ts`), since Chrome once took a page at GitHub's own long address for phishing.
That page takes the code out of the address, gives it to the engine once, and shows what GitHub then
has on record. This server and the browser never hold a token of theirs. Approving on GitHub stays
possible beside it.

**Health never calls clear what it can't know.** Observability says whether anything is missing from
its answer: a source that did not answer, rules that did not run or could not. `/health` says each of
those in a line, and "Nothing is wrong" only when there is none. What brings a service back is the
engine's own jobs, offered on the service's page to those whose role starts them. That page also says
whether Slack was told, as far as the notifier keeps it, and never that somebody read it.

**A backup is good only once it was restored.** A service's page under Health says when the engine last
restored the newest backup of its database beside it and checked it, how far that copy reached, and
offers to try it now. "Never tried from here" is said only when the engine answered so.

**What runs is what the deploys say.** A service's page under Health shows the version its newest deploy
put there, only when that ended well; else the last one known to work. While the service is held at an
earlier version it says so, and what deploying main again would bring. Both jobs are in "Bring it back".

**An SLA here says how soon a service is expected back.** `/health?tab=slas` shows that and how soon a
failure is noticed, beside each service's recorded outages of the last 30 days, and never one as a share
of the other: nobody has promised an uptime. Outages that are not known are said to be so, never to be
none. What noticing leaves of the time is for restoring: the longest of the last goings back, or of the
deploys where there was none, is held against it, from the engine's `times`.

**The network is drawn from the graph files, and listed beside.** `/network` shows what our code is
made of and what uses what, as pgraph draws the files the engine reads from cubletgraph-data. Each view
is an address (`?centre=…&mode=around&layout=radial&selected=…`), so a view can be sent to someone, and
the list under the picture shows the same nodes for whoever can't use a picture, or a browser without
WebGL. An area that reads large files says so (`answers` in its `Area`); any other answer stops at a
million bytes. The drawing (sigma) is a file of its own (`dist/public/chunks/`), loaded only by a page
that shows a picture.

**No page waits for its service.** An area opens on its help and shows every tab at once; what they
hold is read meanwhile (`useFresh`), with the last answer below until the new one comes and a line
that says how old it is. It is kept in memory alone, until the console is closed or loaded again.

**To move an area in**, serve its data at the service's `/console/<area>/…`, give the area's list a
`service`, export an `AreaApp` from the package and name it in `app/src/apps.ts`.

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

On each merge to main, `.github/workflows/image.yml` builds `ghcr.io/sustenaut/console` (public:
no key in it) while CI runs. Once CI has passed, `deploy.yml` takes it and applies `k8s/` to namespace `console` on the Sustenaut k3s
server once `DEPLOY_CONSOLE` is on.

To go back to a version that ran before, start `deploy.yml` by hand with `commit`, all 40
characters of it. Its image is kept, so nothing is built. Where a version has two images, `digest`
picks one; without it, the one that ran last is deployed. The versions there are to go back
to are the [deployments](https://github.com/Sustenaut/console/deployments/main) that succeeded. From
then on merges are not deployed, until someone starts `deploy.yml` with `end_hold`.

pubrules.json's `deploy` block lists what that waits for, and
the deploy walk makes it:

- the address, in Sustenaut/shared-infra's `pubrules.json` (hosting sites);
- the sign-in client `console` in the team realm (Sustenaut/auth's `realm/team.json`), whose secret
  auth's walk generates, for oauth2-proxy and for the tokens the server trades;
- the cookie secret, and the network policy that lets only the proxy reach the console.
