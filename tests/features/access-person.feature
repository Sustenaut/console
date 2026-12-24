Feature: A person's access page
  /access/SLUG inside the console: their sets (Access, the default tab), every change of their
  access (Log, read when it opens) and a controller's Remove person, Resend invitation and Put
  back (Danger zone). Save opens a dialog listing the change; confirming it is the approval,
  and the Log tab opens on the change, followed until it ends.

  Background:
    Given the team holds anna@example.org in data and bob@example.org in data and docs

  Scenario: Their sets; without edit rights Save says why
    When they open "/access/bob[at]example[dot]org"
    Then the page is headed "bob@example.org"
    And the breadcrumbs are "Home, Access, bob@example.org"
    And the page says "Reviewers of docs"
    And the page says "docs-review"
    And there is no button "Add access"
    And the button "Save" is disabled, saying "Changing access needs the access-proposer permission."

  Scenario: Save is on only once there is a whole change
    Given the engine knows them as a controller
    When they open "/access/bob[at]example[dot]org"
    Then the button "Save" is disabled, saying "Add or take away a set first, and choose a set in each new row."
    When they press "Add access"
    Then the button "Save" is disabled, saying "Add or take away a set first, and choose a set in each new row."
    When they choose "access-proposer" as "Set to add"
    Then the button "Save" is enabled

  Scenario: Confirming the dialog starts the change; the Log follows it to its end
    Given the engine knows them as a controller
    And the engine then reports the change "fulfilling", then "applied"
    When they open "/access/bob[at]example[dot]org"
    And they press "Take away data"
    And they press "Add access"
    And they choose "access-proposer" as "Set to add"
    And they press "Save"
    Then the dialog lists "Put them in access-proposer" and "Take them out of data"
    And the engine was not asked to change anything
    When they confirm
    Then the engine was asked 'POST /console/access/changes {"kind":"person","subject":"bob@example.org","asked":[{"change":"join","address":"bob@example.org","set":"access-proposer"},{"change":"leave","address":"bob@example.org","set":"data"}],"blob":"b10b"}'
    And the tab "Log" is open
    And the address is "/access/bob[at]example[dot]org?tab=log"
    And the log was read 1 times

  Scenario: A change in flight on the Log, with its pull request and run, until it is applied
    Given the engine knows them as a controller
    And a change by "owner@example.eu" is in flight
    And the engine then reports the change "fulfilling", then "applied"
    When they open "/access/bob[at]example[dot]org"
    Then the button "Save" is disabled, saying "A change is in flight (owner@example.eu's): wait for it to end."

  Scenario: The Log shows commits, runs and what could not be read
    Given the person's log holds a commit, a run and a problem
    When they open "/access/bob[at]example[dot]org"
    And they open the tab "Log"
    Then the engine was asked "GET /console/access/bob[at]example[dot]org/log"
    And the page says "data → data, docs"
    And the link "access: put bob@example.org in docs" goes to "https://github.com/o/r/commit/abc123" in a new tab
    And the link "a Fulfil" goes to "https://engine.example.org/runs/f0" in a new tab
    And the link "Remove person" goes to "https://engine.example.org/runs/r0" in a new tab
    And the page says "GitHub would not give the history (403)"

  Scenario: A controller's page says controllers are changed by hand
    Given the engine knows them as a controller
    And the person is a controller
    When they open "/access/owner[at]example[dot]eu"
    Then the page says "Controllers are changed by hand, not from this page."
    And there is no button "Add access"

  Scenario: Without edit rights the Danger zone is disabled
    When they open "/access/bob[at]example[dot]org"
    Then the tab "Danger zone" is disabled, saying "Removing, putting back and inviting again is a controller's."

  Scenario: While auth is frozen, Save waits and the Danger zone offers nothing
    Given the engine knows them as a controller
    And auth is frozen until "2026-12-21T13:45:00Z"
    When they open "/access/bob[at]example[dot]org"
    Then the page says "auth is being updated: access changes are paused until 13:45 (your time)."
    And the button "Save" is disabled, saying "auth is being updated: access changes are paused until 13:45 (your time)."
    When they open the tab "Danger zone"
    Then there is no button "Send the invitation again"
    And there is no button "Remove bob@example.org"

  Scenario: A controller removes the person, typing their address
    Given the engine knows them as a controller
    When they open "/access/bob[at]example[dot]org"
    And they open the tab "Danger zone"
    And they open "Remove bob@example.org", type "bob@example.org" and press "Remove now"
    Then the engine was asked 'POST /console/access/removals {"address":"bob@example.org","confirm":"bob@example.org"}'
    And the page says "Removing bob@example.org: follow its run"

  Scenario: A controller sends the invitation again
    Given the engine knows them as a controller
    When they open "/access/bob[at]example[dot]org"
    And they open the tab "Danger zone"
    And they press "Send the invitation again"
    Then the engine was asked 'POST /console/access/resends {"address":"bob@example.org"}'

  Scenario: Within 30 days of a removal, a controller puts the person back
    Given the engine knows them as a controller
    And today is "2026-12-10"
    And the person was removed, the account deleted on "2027-01-08" unless put back
    When they open "/access/bob[at]example[dot]org"
    And they open the tab "Danger zone"
    Then the page says "Keycloak deletes the account on 2027-01-08 unless it is put back."
    And there is no button "Send the invitation again"
    When they open "Put bob@example.org back", type "bob@example.org" and press "Put back now"
    Then the engine was asked 'POST /console/access/restorations {"address":"bob@example.org","confirm":"bob@example.org"}'

  Scenario: Past the deletion day, Put back is not offered
    Given the engine knows them as a controller
    And today is "2026-12-10"
    And the person was removed, the account deleted on "2026-12-01" unless put back
    When they open "/access/bob[at]example[dot]org"
    And they open the tab "Danger zone"
    Then the page does not say "Put bob@example.org back"

  Scenario: Nobody by that address
    When they open "/access/carl[at]example[dot]org"
    Then the page says "config names nobody by that address"
    And the breadcrumbs are "Home, Access, carl@example.org"

  Scenario: An address that is nobody's is shown as it is
    When they open "/access/what"
    Then the page is headed "what"
