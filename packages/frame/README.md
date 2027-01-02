# @sustenaut/frame

The frame our apps stand on: one way of signing a person in, moving between areas, and asking the
server, with each app's content its own. It draws with [`@sustenaut/ui`](https://github.com/Sustenaut/ui),
which only presents.

| Import | What it has |
|---|---|
| `@sustenaut/frame` | What an area says about itself (`Area`, `Action`) and gives for pages of its own (`Pages`), and what is worked out for one person (`offered`): the sidebar, the search, the landing page and each area's page all come from that one list. `problems` names the mistakes in it. |
| `@sustenaut/frame/fresh` | Shows what was read before while it is read again. |
| `@sustenaut/frame/page` | `SignedIn` finds out who is there; `Frame` draws everything around a page. Dark mode follows the device until the person presses the switch; their browser keeps that, and how they left the sidebar. |
| `@sustenaut/frame/theme` | `applyKept`, for a script in the page's head, so the page never shows in the other colours first. |
| `@sustenaut/frame/server` | `createHandler`: the page with its rules, `/api/me`, `/healthz`, and the app's handlers below `/api/`. |

What an app gives: its name, mark, and how people sign in and out (`App`); what its pages get besides
what every page does (`given`); what it adds to the landing page and to an area's; who asks (`who`);
its handlers; and the addresses its server answers itself (`own`), which only lead on to another.

What the server does for every app, and no app can switch off:

- The page runs its own scripts and styles alone, and stands in no other page.
- A handler is called for a signed-in person only. A change reaches it only from the app's own page
  (`Origin`), as JSON of at most 16 KB, and it is given the text already read.
- `who` has no default, as a header is only worth what stands in front of the server. It gives what
  the browser may be told (`shown`) apart from what the handlers need (`kept`, a token among it);
  `/api/me` answers the name, the permissions and the sites, and nothing else an app puts there.
- A name the server answers itself is no area's. A mistake in these stops the server at start.

An app's stylesheet tells Tailwind to scan this package (`@source`). `tests/features/frame.feature`
in the console shows all of this with an app that is not the console.
