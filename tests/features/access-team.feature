Feature: The team's access, inside the console
  /access is drawn by the area's own package under the console's bar, from what the engine answers
  the signed-in person. The Help tab (the default) says how the page works, and is there before the
  engine has answered. The Team tab shows who is in which permission set as dots, one page of 25 at
  a time, filtered by the engine; the filters and the tab live in the address's query.
  Controllers have every set without being in it: their rows show rings, not dots. The State tab
  shows the converger's last check and the change in flight, linked to the commit, the walk and the
  runs. The Danger zone (marked with the warning icon) is a controller's or an access-proposer's:
  invite a person, make a set or edit a set, one tab each, Invite first; its confirm dialog is the
  approval.

  Background:
    Given the team holds anna@example.org in data and bob@example.org in data and docs

  Scenario: The help and every tab are there before the engine has answered
    Given the engine takes its time
    When they open "/access"
    Then the tab "Help" is open
    And the page says "A set is a named group of permissions"
    And the tab "Team" shows that it is reading
    And the tab "State" shows that it is reading
    And the engine was asked "GET /console/access"
    And the engine was asked "GET /console/access/people"
    When they open the tab "Team"
    Then the page says "Reading who has access…"
    And there is no row "bob@example.org"
    When the engine answers
    Then the row "bob@example.org" links to "/access/bob[at]example[dot]org" and has dots in "data, docs"
    And the page says "Read at"
    And no tab shows that it is reading

  Scenario: Coming back, what was read before is shown while it is read again
    When they open "/access?tab=team"
    And they follow "bob@example.org"
    Then the breadcrumbs are "Home, Access, bob@example.org"
    Given the engine takes its time, and now holds carl@example.org too
    When they go back
    Then the row "bob@example.org" links to "/access/bob[at]example[dot]org" and has dots in "data, docs"
    And the tab "Team" shows that it is reading
    And the page says "Below is what was read at"
    And there is no row "carl@example.org"
    When the engine answers
    Then the row "carl@example.org" links to "/access/carl[at]example[dot]org" and has dots in "docs"
    And no tab shows that it is reading

  Scenario: An older answer that comes late does not replace a newer one
    Given the engine takes its time
    When they open "/access?tab=team"
    Then the engine was asked "GET /console/access/people"
    When they follow "Home" in the breadcrumbs
    Given the engine now holds carl@example.org too, and answers at once, but not what it was asked before
    When they go back
    Then the row "carl@example.org" links to "/access/carl[at]example[dot]org" and has dots in "docs"
    When the engine answers
    And they open the tab "Help"
    And they open the tab "Team"
    Then the row "carl@example.org" links to "/access/carl[at]example[dot]org" and has dots in "docs"

  Scenario: Reading it again fails: what was read before stays, and says how old it is
    When they open "/access?tab=team"
    And they follow "bob@example.org"
    Then the breadcrumbs are "Home, Access, bob@example.org"
    When the engine goes down
    And they go back
    Then the page says "The service did not answer as it should."
    And the page says "Below is what was read at"
    And the row "bob@example.org" links to "/access/bob[at]example[dot]org" and has dots in "data, docs"

  Scenario: A filter that can't be read shows no other filter's people, and can be taken away
    When they open "/access?tab=team"
    Then the row "bob@example.org" links to "/access/bob[at]example[dot]org" and has dots in "data, docs"
    When the engine goes down
    And they type "x" as "Name"
    Then the page says "The service did not answer as it should."
    And there is no row "bob@example.org"

  Scenario: A link to the Danger zone waits to hear whether they may use it
    Given the engine takes its time
    When they open "/access?tab=danger"
    Then the tab "Danger zone" is open
    And the tab "Danger zone" shows that it is reading
    And the page says "Reading who has access…"
    When the engine answers
    Then the tab "Help" is open
    And the address is "/access"

  Scenario: The Team tab, with a breadcrumb, each person a row of dots linking to their page
    When they open "/access?tab=team"
    Then the breadcrumbs are "Home, Access"
    And the tab "Team" is open
    And the engine was asked "GET /console/access/people"
    And the row "bob@example.org" links to "/access/bob[at]example[dot]org" and has dots in "data, docs"
    And the row "owner@example.eu" links to "/access/owner[at]example[dot]eu" and has dots in ""
    And the row "owner@example.eu" has rings in "access-proposer, data, docs"
    And the row "bob@example.org" has rings in ""
    And the page says "controller"
    And the page says "3 people"

  Scenario: The filters are one row a test can select, every control the shared height
    When they open "/access?tab=team"
    Then the filter row "team-filters" is the search "Filter people"
    And the filter row's name field, domain list and Sets button are each the shared control height

  Scenario: Filters ask the engine again and are kept in the URL
    When they open "/access?tab=team"
    And they type "bo" as "Name"
    And they choose "example.org" as "Domain"
    And they tick "docs"
    Then the engine was asked "GET /console/access/people?name=bo&domain=example.org&set=docs"
    And the address is "/access?tab=team&name=bo&domain=example.org&set=docs"

  Scenario: The URL's query is where the page starts, and Next moves to the next page
    When they open "/access?domain=example.org"
    Then the engine was asked "GET /console/access/people?domain=example.org"
    When they press "Next"
    Then the address is "/access?domain=example.org&page=2"

  Scenario: Without edit rights the Danger zone is disabled, saying why
    When they open "/access"
    Then the tab "Danger zone" is disabled, saying "Changing access needs the access-proposer permission"

  Scenario: The State tab shows the converger's last check
    When they open "/access"
    And they open the tab "State"
    Then the page says "the realm team holds the access config"
    And the page says "No change is in flight"
    And the address is "/access?tab=state"

  Scenario: The State tab links the commit, the walk that checked it and each removal's run
    Given bob@example.org was removed by the run "/runs/r0"
    When they open "/access"
    And they open the tab "State"
    Then the link "c0ffee000000" goes to "https://github.com/Sustenaut/release-state/commit/c0ffee0000000000000000000000000000000000" in a new tab
    And the link "Runs of Sustenaut/release-state" goes to "https://engine.example.org/services/Sustenaut/release-state" in a new tab
    And the link "removed (done)" goes to "https://engine.example.org/runs/r0" in a new tab

  Scenario: The Danger zone tab carries the warning icon and opens on Invite, saying what each tab does
    Given the engine knows them as a controller
    When they open "/access"
    Then the tab "Danger zone" shows the warning icon
    When they open the tab "Danger zone"
    Then the tab "Invite a person" is open
    And the page says "Give someone an account and put them in sets."
    And the help for "Email address" says "Where the invitation goes, and the name they sign in with. Kept in lower case."
    When they open the tab "New set"
    Then the address is "/access?tab=danger&action=new-set"
    And the page says "Make a permission set"
    And the help for "Name" says "Short, lower case, with dashes, like docs-reviewers. It cannot be renamed later."
    When they open the tab "Team"
    Then the address is "/access?tab=team"

  Scenario: A link to a Danger zone tab, opened without edit rights, shows Team and drops it from the URL
    When they open "/access?tab=danger&action=new-set&name=bo"
    Then the tab "Team" is open
    And the address is "/access?name=bo"

  Scenario: A link to a Danger zone tab opens it
    Given the engine knows them as a controller
    When they open "/access?tab=danger&action=edit-set"
    Then the tab "Edit a set" is open
    And the page says "Everyone in the set gets the new permission."

  Scenario: A problem is shown in place of the team's state, beside the help
    Given the engine could not read the access config: "state.json has no access block"
    When they open "/access"
    Then the tab "Help" is open
    When they open the tab "State"
    Then the page says "state.json has no access block"

  Scenario: A controller invites a person: the dialog's confirmation starts the change, then State follows it
    Given the engine knows them as a controller
    And the engine then reports the change "merged", then "applied"
    When they open "/access"
    And they open the tab "Danger zone"
    And they type "Dora@Example.org" as "Email address"
    And they tick "docs"
    And they press "Invite"
    Then the page says "dora@example.org gets an account and an invitation, in docs."
    And the engine was not asked to change anything
    When they confirm
    Then the engine was asked 'POST /console/access/changes {"kind":"invite","subject":"dora@example.org","asked":[{"change":"add-person","address":"dora@example.org","sets":["docs"]}],"blob":"b10b"}'
    And the tab "State" is open
    And the page says "Applied"
    And the spinner is gone

  Scenario: A controller makes a set
    Given the engine knows them as a controller
    When they open "/access"
    And they open the tab "Danger zone"
    And they open the tab "New set"
    And they type "ops" as "Name"
    And they type "Runs things" as "What it is for"
    And they choose "sustenaut.eu/data-write" as "Its first permission"
    And they press "Make the set"
    And they confirm
    Then the engine was asked 'POST /console/access/changes {"kind":"set","subject":"ops","asked":[{"change":"describe","set":"ops","description":"Runs things"},{"change":"grant","set":"ops","permission":"sustenaut.eu/data-write"}],"blob":"b10b"}'

  Scenario: A controller edits a set: only the permissions it lacks are offered
    Given the engine knows them as a controller
    When they open "/access"
    And they open the tab "Danger zone"
    And they open the tab "Edit a set"
    Then the address is "/access?tab=danger&action=edit-set"
    When they choose "docs" as "Set"
    And they choose "sustenaut.eu/data-write" as "Add a permission"
    And they press "Change the set"
    Then the page says "It holds sustenaut.eu/data-write too."
    When they confirm
    Then the engine was asked 'POST /console/access/changes {"kind":"set","subject":"docs","asked":[{"change":"grant","set":"docs","permission":"sustenaut.eu/data-write"}],"blob":"b10b"}'

  Scenario: A change refused is shown as the engine said it
    Given the engine knows them as a controller
    And the engine refuses changes, saying "a change is in flight" and "owner@example.eu's, since 20:59"
    When they open "/access"
    And they open the tab "Danger zone"
    And they open the tab "New set"
    And they type "ops" as "Name"
    And they type "Runs things" as "What it is for"
    And they press "Make the set"
    And they confirm
    Then the page says "a change is in flight"
    And the page says "owner@example.eu's, since 20:59"

  Scenario: While auth is frozen, the page says until when and the Danger zone waits
    Given the engine knows them as a controller
    And auth is frozen until "2026-12-21T13:45:00Z"
    When they open "/access"
    Then the page says "auth is being updated: access changes are paused until 13:45 (your time)."
    When they open the tab "Danger zone"
    Then the button "Invite" is disabled

  Scenario: While a change is in flight, the Danger zone waits and State offers Request cancel
    Given the engine knows them as a controller
    And a change by "anna@example.org" is in flight
    When they open "/access"
    And they open the tab "Danger zone"
    Then the page says "A change is in flight (anna@example.org's): wait for it to end."
    And the button "Invite" is disabled
    When they open the tab "New set"
    Then the button "Make the set" is disabled
    When they open the tab "State"
    Then a spinner shows the change in flight
    When they press "Request cancel"
    Then the engine was asked 'POST /console/access/changes/c1/cancel {}'

  Scenario: A person's page is one more step in the breadcrumbs, and Back returns to the same view
    When they open "/access?tab=team&name=bo"
    And they follow "bob@example.org"
    Then the page is headed "bob@example.org"
    And the breadcrumbs are "Home, Access, bob@example.org"
    And the address is "/access/bob[at]example[dot]org"
    And the window is titled "bob@example.org · Sustenaut"
    When they go back
    Then the page is headed "Access"
    And the address is "/access?tab=team&name=bo"

  Scenario: The breadcrumb leads back to the team
    When they open "/access/bob[at]example[dot]org?tab=log"
    And they follow "Access" in the breadcrumbs
    Then the page is headed "Access"
    And the address is "/access"

  Scenario: An action of the console's own opens in place, from the landing page
    When they open "/"
    Then the link "See the team and their roles" goes to "/access?tab=team"
    When they follow "See the team and their roles"
    Then the tab "Team" is open

  Scenario: And from the search
    When they open "/"
    And they search for "my roles" and press Enter
    Then the tab "Team" is open
    And the address is "/access?tab=team"

  Scenario: A sign-in that ended since says so
    Given their sign-in has ended at the engine
    When they open "/access"
    Then the page says "Your sign-in has ended. Load the page again to sign in."

  Scenario: An engine that can't be reached is never an empty team
    Given the engine is down
    When they open "/access"
    Then the page says "The service did not answer as it should."
    And the page does not say "What you asked for may have started"

  Scenario: A change whose answer never came may have started, and the page says so
    Given the engine knows them as a controller
    When they open "/access/bob[at]example[dot]org"
    And they press "Take away docs"
    And they press "Save"
    And the engine goes down
    And they confirm
    Then the page says "What you asked for may have started: load the page again to see."

  Scenario Outline: What else can go wrong between the page and the console
    When they open "/access/bob[at]example[dot]org"
    Then the page says "Reviewers of docs"
    When <what> before they open the tab "Log"
    Then the page says "<said>"

    Examples:
      | what                       | said                                 |
      | the network goes           | The console can't be reached.        |
      | something answers with 504 | The answer was 504                   |
