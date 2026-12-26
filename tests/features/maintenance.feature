Feature: Maintenance, inside the console
  The scheduled runs across the fleet, freezes and admin windows, at /maintenance, as the engine
  gives them at /console/maintenance. The Help tab (the default) needs nothing from the engine.

  Background:
    Given the engine may freeze auth, or open its admin window, for up to 30 minutes

  Rule: Finding the way

    Scenario: The help and every tab are there before the engine has answered
      Given the engine takes its time
      When they open "/maintenance"
      Then the tab "Help" is open
      And the page says "It never ends by itself: someone presses Unfreeze."
      And the tab "Fleet runs" shows that it is reading
      And the tab "State" shows that it is reading
      When they open the tab "State"
      Then the page says "Reading the freezes and admin windows…"
      When the engine answers
      Then the page says "Nothing is frozen, and no admin window is open"
      And no tab shows that it is reading

    Scenario: A link of the landing page leads to the form
      When they open "/"
      And they follow "Freeze account changes"
      Then the page is headed "Maintenance"
      And the tab "Danger zone" is open
      And the tab "Freeze account changes" is open

    Scenario: What the state repositories get wrong is said
      Given the engine says of the freezes "Sustenaut/release-state/freezes.json: not JSON"
      And the engine says of the fleet runs "Sustenaut/release-state/fleet-runs.json: not JSON"
      When they open "/maintenance?tab=state"
      Then the page says "Sustenaut/release-state/freezes.json: not JSON"
      When they open the tab "Fleet runs"
      Then the page says "Sustenaut/release-state/fleet-runs.json: not JSON"

    Scenario: A page that could not be read is read again at a press
      Given the engine stumbles
      When they open "/maintenance?tab=state"
      Then the page says "The answer was 500"
      When the engine is back
      And they press "Try again"
      Then the page says "Nothing is frozen, and no admin window is open"

    Scenario: A look that fails after a button's newer answer spoils nothing
      Given auth is frozen past its end
      When they open "/maintenance?tab=state"
      Then the page says "auth is still frozen"
      Given the next look fails, and is slow to
      When they press "Unfreeze auth"
      Then the page says "Nothing is frozen, and no admin window is open"
      When the slow look has failed
      Then the page does not say "The answer was 500"

    Scenario: What holds the engine's deploys is said, until it ends
      Given a wave and its release are under way
      When they open "/maintenance?tab=state"
      Then the page says "Held until what is under way ends"
      And deploys are held by "A release wave approved, A release merging"
      When the wave has ended
      Then the page says "Nothing holds a deploy of the engine"

  Rule: Admin windows

    Scenario: Opening one asks first, then shows each step until it is open, and closes it
      When they open "/maintenance?tab=danger"
      And they type "10" as "Minutes"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      Then the page says "Its admin tunnel opens for 10 minutes, then the engine closes it."
      And the page says "The journal says why: fix a client"
      When they confirm with "Open the window"
      Then the engine was asked 'POST /console/maintenance/windows {"repository":"Sustenaut/auth","minutes":10,"reason":"fix a client"}'
      And the dialog says "Container started (its pod is Pending)", with a spinner
      When the engine has opened the window
      Then the dialog is gone
      And the tab "State" is open
      And the page says "The admin tunnel of auth is open until"
      And the step "Open: Verdict read" is "done"
      When they press "Close the admin window"
      Then the engine was asked "POST /console/maintenance/windows/f1/close {}"
      And the page says "Nothing is frozen, and no admin window is open"
      And the page says "Admin window of auth"

    Scenario: Cancelled while it opens, the question stays until the engine has closed it
      When they open "/maintenance?tab=danger"
      And they type "10" as "Minutes"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      Then the dialog says "Container started (its pod is Pending)", with a spinner
      When they confirm with "Cancel"
      Then the engine was asked "POST /console/maintenance/windows/f1/cancel {}"
      And the dialog says "Cancelling. What was started ends first, then the window is closed", with a spinner
      When the engine has undone it
      Then the dialog is gone
      And the page says "Admin window of auth was cancelled. Nothing is open or frozen."
      And the tab "Danger zone" is open
      And the field "Why" still holds "fix a client"

    Scenario: One that was cancelled but could not be closed says so
      When they open "/maintenance?tab=danger"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      And they confirm with "Cancel"
      Then the engine was asked "POST /console/maintenance/windows/f1/cancel {}"
      When the engine could not undo it: "the API server said 403"
      Then the dialog is gone
      And the page says "Admin window of auth was cancelled, but it could not be undone."
      And the page says "the API server said 403"

    Scenario: A look that fails while it opens is made again; one after a cancel is said
      When they open "/maintenance?tab=danger"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      Then the dialog says "Container started (its pod is Pending)", with a spinner
      Given the next look fails, and is slow to
      When the slow look has failed
      Then the dialog says "Container started (its pod is Pending)", with a spinner
      When they confirm with "Cancel"
      Then the dialog is gone
      And the page says "The answer was 500"

    Scenario: One that is opening is seen in State too, step by step, and cancelled there
      Given the engine is opening a window
      When they open "/maintenance?tab=state"
      Then the step "Open: Container started" is "running", saying "its pod is Pending"
      And there is no button "Close the admin window"
      When they press "Cancel"
      Then the engine was asked "POST /console/maintenance/windows/f1/cancel {}"
      And the page says "Cancelling: Open: Container started"
      And there is no button "Cancel"
      When the engine has undone it
      Then the page says "Nothing is frozen, and no admin window is open"
      And the page says "Cancelled"

    Scenario: One that could not be closed says why, and is closed again
      Given the engine could not close the window: "the API server said 403"
      When they open "/maintenance?tab=state"
      Then the page says "Not closed"
      And the page says "the API server said 403"
      When the engine refuses with "it is closing: wait for it"
      And they press "Close again"
      Then the page says "it is closing: wait for it"

    Scenario Outline: The form names what is wrong and asks the engine nothing
      When they open "/maintenance?tab=danger"
      And they type "<minutes>" as "Minutes"
      And they press "Open the window"
      Then the page says "<said>"
      And the engine was asked to change nothing

      Examples:
        | minutes | said                              |
        | 31      | Give a whole number from 1 to 30. |
        | 5       | Fill this in.                     |

  Rule: Freezes

    Scenario: Freezing says what stops, and the freeze stays until someone ends it
      When they open "/maintenance?tab=danger&action=freeze"
      And they type "1" as "Minutes"
      And they type "switch" as "Why"
      And they press "Freeze"
      Then the page says "Its deploy workflow auth.yml is off, and no run of auth starts."
      And the page says "After 1 minute, auth turns red until someone presses Unfreeze."
      When they confirm with "Freeze auth"
      Then the engine was asked 'POST /console/maintenance/freezes {"repository":"Sustenaut/auth","minutes":1,"reason":"switch"}'
      When the engine has frozen auth
      Then the page says "auth is frozen: accounts, clients and permissions can't change."
      When they open the tab "Danger zone"
      Then the page says "Freeze of auth is on. End it first, or wait until it ends."
      When they open the tab "State"
      And they press "Unfreeze auth"
      Then the engine was asked "POST /console/maintenance/freezes/f1/unfreeze {}"
      And the page says "Nothing is frozen, and no admin window is open"

    Scenario: One past its end is still a freeze
      Given auth is frozen past its end
      When they open "/maintenance?tab=state"
      Then the page says "auth is still frozen, past its end"

    Scenario: One that could not be ended is ended again
      Given the engine could not unfreeze auth: "a deadline"
      When they open "/maintenance?tab=state"
      Then there is a button "Unfreeze again"

    Scenario: Refused, the form keeps what was filled in and says why
      When they open "/maintenance?tab=danger&action=freeze"
      And the engine refuses with "not frozen: owner@example.org's change is in flight"
      And they type "a very good reason" as "Why"
      And they press "Freeze"
      And they confirm with "Freeze auth"
      Then the page says "not frozen: owner@example.org's change is in flight"
      And the field "Why" still holds "a very good reason"

    Scenario: A reason is one line
      When they open "/maintenance?tab=danger&action=freeze"
      And they give a reason of 201 characters
      And they press "Freeze"
      Then the page says "Keep it to 200 characters."

    Scenario: Of more than one thing, the person chooses which
      Given the engine may freeze notes too, for up to 5 minutes and without an admin window
      When they open "/maintenance?tab=danger&action=freeze"
      And they type "switch" as "Why"
      And they press "Freeze"
      Then the page says "Fill this in."
      When they choose "notes" as "Of"
      And they press "Freeze"
      Then the page says "Give a whole number from 1 to 5."
      When they open the tab "Open an admin window"
      Then the field "Of" still holds "Sustenaut/auth"

    Scenario: An instance that declares none says so
      Given the engine may freeze nothing
      When they open "/maintenance?tab=danger"
      Then the page says "No state repository declares an admin tunnel."

    Scenario: An engine that freezes nothing says so, and the fleet runs are there all the same
      Given an engine without freezes
      When they open "/maintenance?tab=state"
      Then the page says "This engine freezes nothing"
      When they open the tab "Fleet runs"
      Then there is a button "Run nightly now"

  Rule: Fleet runs

    Scenario: Each run says when it goes, and how the latest went
      When they open "/maintenance?tab=runs"
      Then the page says "Every day at 02:41 UTC"
      And the page says "Next: "
      And the run "nightly" went "failed on GitHub, waiting for a person on GitHub, skipped"
      And the link "on GitHub" goes to "https://github.com/o/r/actions/runs/7" in a new tab
      And the page says "Tue at 06:00 UTC. When floors.json changes"
      And the page says "Not started yet."
      And the page says "Only when someone runs it"
      And the page says "It has no next time."

    Scenario: Run now asks first, and is followed until it ends
      Given no run of nightly is going
      When they open "/maintenance?tab=runs"
      And they press "Run nightly now"
      Then the page says "Its next time stays as it is"
      When they confirm with "Run it now"
      Then the engine was asked "POST /console/maintenance/fleet-runs/nightly/run {}"
      And the run "nightly" went "starting, failed on GitHub"
      And the page says "dana@example.org"
      When GitHub has ended the run
      Then the run "nightly" went "done on GitHub, failed on GitHub"

    Scenario: Refused, it says why at that run
      Given no run of nightly is going
      When they open "/maintenance?tab=runs"
      And the engine refuses with "a run of fleet-nightly.yml is in flight"
      And they press "Run nightly now"
      And they confirm with "Run it now"
      Then the page says "a run of fleet-nightly.yml is in flight"

    Scenario: Cancel starts nothing
      Given no run of nightly is going
      When they open "/maintenance?tab=runs"
      And they press "Run nightly now"
      And they press "Cancel"
      Then the engine was asked to change nothing

    Scenario: While one goes, the button waits and says why
      When they open "/maintenance?tab=runs"
      Then the button "Run nightly now" waits, saying "A run of nightly is going: wait for it to end."

    Scenario: No fleet runs at all
      Given the engine declares no fleet runs
      When they open "/maintenance?tab=runs"
      Then the page says "No state repository declares a fleet run."
