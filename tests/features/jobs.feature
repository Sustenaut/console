Feature: Jobs, inside the console
  Everything a person can start, and every run of it, at /jobs, as the engine gives them at
  /console/jobs: what a job asks and says is the engine's, so a new one needs no change here.
  The Help tab (the default) needs nothing from the engine.

  Background:
    Given the engine can open an admin window of auth, freeze it, or run the nightly

  Rule: Finding the way

    Scenario: The help and every tab are there before the engine has answered
      Given the engine takes its time
      When they open "/jobs"
      Then the tab "Help" is open
      And the page says "It never ends by itself: someone unfreezes it."
      And the tab "Start" shows that it is reading
      And the tab "Runs" shows that it is reading
      When they open the tab "Runs"
      Then the page says "Reading the runs…"
      When the engine answers
      Then the page says "Nothing runs."
      And no tab shows that it is reading

    Scenario Outline: An old address of Maintenance leads here: <old>
      When they open "<old>"
      Then the address is "<new>"
      And the page is headed "Jobs"

      Examples:
        | old                                    | new                              |
        | /maintenance                           | /jobs                            |
        | /maintenance?tab=state                 | /jobs?tab=runs                   |
        | /maintenance?tab=runs                  | /jobs?tab=runs                   |
        | /maintenance?tab=danger                | /jobs?tab=start&job=window.open  |
        | /maintenance?tab=danger&action=freeze  | /jobs?tab=start&job=freeze.start |

    Scenario: A link of the landing page leads to the form
      When they open "/"
      And they follow "Freeze account changes"
      Then the page is headed "Jobs"
      And the tab "Start" is open
      And there is a button "Freeze"

    Scenario: The jobs say when they run by themselves, and are found by any of their words
      When they open "/jobs?tab=start"
      Then the page says "Every day at 02:41 UTC. Next: "
      And the jobs shown are "Open an admin window, Freeze account changes, Run nightly now"
      When they type "tunnel" as "Find a job"
      Then the jobs shown are "Open an admin window"
      When they type "nothing like it" as "Find a job"
      Then the page says "No job is called that."

    Scenario: A job is opened from the list, and left again
      When they open "/jobs?tab=start"
      And they press "Run nightly now"
      Then there is a button "Run it now"
      When they press "All jobs"
      Then the jobs shown are "Open an admin window, Freeze account changes, Run nightly now"

    Scenario: What the state repositories get wrong is said
      Given the engine says of the jobs "Sustenaut/release-state/freezes.json: not JSON"
      When they open "/jobs?tab=start"
      Then the page says "Sustenaut/release-state/freezes.json: not JSON"

    Scenario: No jobs at all, or none by that name
      Given the engine has no jobs
      When they open "/jobs?tab=start"
      Then the page says "There is no job to start."
      When they open "/jobs?tab=start&job=window.open"
      Then the page says "The engine has no such job now."

    Scenario: A page that could not be read is read again at a press
      Given the engine stumbles
      When they open "/jobs?tab=runs"
      Then the page says "The answer was 500"
      When the engine is back
      And they press "Try again"
      Then the page says "Nothing runs."

  Rule: Starting a job

    Scenario: It asks first, shows each step until it stands, and leads to its run
      When they open "/jobs?tab=start&job=window.open"
      And they type "10" as "Minutes"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      Then the page says "Open an admin window of auth?"
      And the page says "Its admin tunnel opens for 10 min, then the engine closes it."
      And the page says "The journal says why: fix a client"
      When they confirm with "Open the window"
      Then the engine was asked 'POST /console/jobs/window.open/start {"values":{"repository":"Sustenaut/auth","minutes":10,"reason":"fix a client"}}'
      And the dialog says "Open: Container started (its pod is Pending)", with a spinner
      When the engine has opened the window
      Then the dialog is gone
      And the address is "/jobs/runs/window:f1"
      And the page says "The admin tunnel is open. The engine closes it at its end. Expected end: "
      And the step "Open: Verdict read" is "done"
      When they press "Close the admin window"
      Then the engine was asked "POST /console/jobs/runs/window:f1/close {}"
      And the page says "Ended"
      And there is no button "Close the admin window"

    Scenario: What a job asks next may depend on what was chosen first
      Given the engine can publish a release of tool or other again, and deploy shop at "a1b2c3d Sell more"
      When they open "/jobs?tab=start&job=repository.publish-wheel"
      Then the field "Version" waits for the one above
      When they choose "tool" as "Of"
      Then "Version" offers "1.1.0, 1.0.0"
      When they choose "1.0.0" as "Version"
      And they choose "other" as "Of"
      Then the field "Version" still holds "3.0.0"
      When they choose "tool" as "Of"
      Then the field "Version" still holds ""
      When they press "Publish it"
      Then the page says "Fill this in."
      When they choose "1.0.0" as "Version"
      And they press "Publish it"
      Then the page says "Publish 1.0.0 of tool again?"
      When they confirm with "Publish it"
      Then the engine was asked 'POST /console/jobs/repository.publish-wheel/start {"values":{"repository":"Sustenaut/tool","version":"1.0.0"}}'

    Scenario: A refused start shows what there is now
      Given the engine can publish a release of tool or other again, and deploy shop at "a1b2c3d Sell more"
      When they open "/jobs?tab=start&job=repository.deploy-again"
      Then "Commit" offers "a1b2c3d Sell more"
      When the engine refuses with "Shop's main is at d4e5f6a now, not at a1b2c3d."
      And main of shop is at "d4e5f6a Sell even more"
      And they press "Deploy it"
      And they confirm with "Deploy it"
      Then the page says "Shop's main is at d4e5f6a now, not at a1b2c3d."
      And "Commit" offers "d4e5f6a Sell even more"

    Scenario: The form opens up once the run that held it has ended
      Given the nightly is going
      When they open "/jobs?tab=start&job=fleet-run.nightly"
      Then the button "Run it now" waits, saying "A run of nightly is going: wait for it to end."
      When the nightly has ended
      Then the button "Run it now" can be pressed

    Scenario: Its button comes back soon after the run ended, not only at the next slow look
      Given the console looks every 300 ms
      And the nightly is going
      When they open "/jobs?tab=start&job=fleet-run.nightly"
      Then the button "Run it now" waits, saying "A run of nightly is going: wait for it to end."
      When the nightly has ended, which the engine has yet to see on GitHub
      Then the button "Run it now" waits, saying "A run of nightly is going: wait for it to end."
      When the nightly has ended
      Then the button "Run it now" can be pressed

    Scenario: Cancelled while it starts, the question stays until the engine has undone it
      When they open "/jobs?tab=start&job=window.open"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      Then the dialog says "Open: Container started (its pod is Pending)", with a spinner
      When they confirm with "Cancel"
      Then the engine was asked "POST /console/jobs/runs/window:f1/cancel {}"
      And the dialog says "Cancelling. What was started ends first, then it is undone", with a spinner
      When the engine has undone it
      Then the dialog is gone
      And the page says "Admin window of auth was cancelled. Nothing is left of it."
      And the field "Why" still holds "fix a client"

    Scenario: One that was cancelled but could not be undone says so
      When they open "/jobs?tab=start&job=window.open"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      And they confirm with "Cancel"
      Then the engine was asked "POST /console/jobs/runs/window:f1/cancel {}"
      When the engine could not undo it: "the API server said 403"
      Then the dialog is gone
      And the page says "Admin window of auth was cancelled, but it could not be undone."
      And the page says "the API server said 403"

    Scenario: A look that fails while it starts is made again; one after a cancel is said
      When they open "/jobs?tab=start&job=window.open"
      And they type "fix a client" as "Why"
      And they press "Open the window"
      And they confirm with "Open the window"
      Then the dialog says "Open: Container started (its pod is Pending)", with a spinner
      Given the next look fails, and is slow to
      When the slow look has failed
      Then the dialog says "Open: Container started (its pod is Pending)", with a spinner
      When they confirm with "Cancel"
      Then the dialog is gone
      And the page says "The answer was 500"

    Scenario: A job that asks nothing and can't be cancelled leads to its run at once
      When they open "/jobs?tab=start&job=fleet-run.nightly"
      And they press "Run it now"
      Then the page says "Its next time stays as it is"
      When they confirm with "Run it now"
      Then the engine was asked 'POST /console/jobs/fleet-run.nightly/start {"values":{}}'
      And the address is "/jobs/runs/fleet-run:nightly-2"
      And the page says "GitHub was asked to start it"
      When GitHub has ended the run
      Then the page says "Done"
      And the link "See it on GitHub" goes to "https://github.com/o/r/actions/runs/8" in a new tab

    Scenario: Turned down at the question, nothing starts
      When they open "/jobs?tab=start&job=fleet-run.nightly"
      And they press "Run it now"
      And they press "Cancel"
      Then the engine was asked to change nothing

    Scenario: Refused, the form keeps what was filled in and says why
      When they open "/jobs?tab=start&job=freeze.start"
      And the engine refuses with "not frozen: owner@example.org's change is in flight"
      And they type "a very good reason" as "Why"
      And they press "Freeze"
      Then the page says "Freeze auth?"
      And the page says "Start no deploy of it from a laptop meanwhile"
      When they confirm with "Freeze"
      Then the page says "not frozen: owner@example.org's change is in flight"
      And the field "Why" still holds "a very good reason"

    Scenario: While it can't be started, the button waits and says why
      Given the job "freeze.start" is blocked: "Admin window of auth is on."
      When they open "/jobs?tab=start"
      Then the button "Freeze account changes" waits, saying "Admin window of auth is on."
      When they open "/jobs?tab=start&job=freeze.start"
      Then the page says "Admin window of auth is on." once
      And the button "Freeze" waits, saying "Admin window of auth is on."

    Scenario: Refused for what it now waits for, the page says so once, and no longer once it can be started
      When they open "/jobs?tab=start&job=freeze.start"
      And the engine refuses with "Admin window of auth is on."
      And they type "a very good reason" as "Why"
      And they press "Freeze"
      Then the page says "Freeze auth?"
      Given the job "freeze.start" is blocked: "Admin window of auth is on."
      When they confirm with "Freeze"
      Then the button "Freeze" waits, saying "Admin window of auth is on."
      And the page says "Admin window of auth is on." once
      Given the job "freeze.start" is blocked: ""
      Then the button "Freeze" can be pressed
      And the page does not say "Admin window of auth is on."

    Scenario: Its button comes back by itself, also when no run ends then
      Given the job "freeze.start" is blocked: "A run of it is going: wait for it to end."
      When they open "/jobs?tab=start&job=freeze.start"
      Then the button "Freeze" waits, saying "A run of it is going: wait for it to end."
      Given the job "freeze.start" is blocked: ""
      Then the button "Freeze" can be pressed

    Scenario Outline: One that is going already leads to its run, from <page>
      Given the nightly is going
      When they open "<page>"
      Then the link "See it on GitHub" goes to "https://github.com/Sustenaut/release-controlplane/actions/runs/7" in a new tab
      When they follow "Fleet run nightly"
      Then the address is "/jobs/runs/fleet-run:nightly-2"
      And the page says "Running on GitHub"

      Examples:
        | page                                  |
        | /jobs?tab=start                       |
        | /jobs?tab=start&job=fleet-run.nightly |

    Scenario Outline: The form names what is wrong and asks the engine nothing
      When they open "/jobs?tab=start&job=window.open"
      And they type "<minutes>" as "Minutes"
      And they press "Open the window"
      Then the page says "<said>"
      And the engine was asked to change nothing

      Examples:
        | minutes | said                              |
        | 31      | Give a whole number from 1 to 30. |
        | 5       | Fill this in.                     |

    Scenario: A reason is one line
      When they open "/jobs?tab=start&job=freeze.start"
      And they give a reason of 201 characters
      And they press "Freeze"
      Then the page says "Keep it to 200 characters."

    Scenario: A choice lowers what another field takes
      Given the engine can freeze notes too, for up to 5 minutes
      When they open "/jobs?tab=start&job=freeze.start"
      And they type "switch" as "Why"
      And they press "Freeze"
      Then the page says "Fill this in."
      When they choose "notes" as "Of"
      And they press "Freeze"
      Then the page says "Give a whole number from 1 to 5."

  Rule: The runs

    Scenario: One that is starting is seen step by step, and cancelled there
      Given the engine is opening a window
      When they open "/jobs?tab=runs"
      Then the step "Open: Container started" is "running", saying "its pod is Pending"
      When they press "Cancel"
      Then the engine was asked "POST /console/jobs/runs/window:f1/cancel {}"
      And the page says "Cancelling: Open: Container started"
      And there is no button "Cancel"
      When the engine has undone it
      Then the page says "Nothing runs."
      And the runs that ended are "Admin window of auth: Cancelled, Fleet run nightly: Failed"

    Scenario: One that could not be closed says why, and is closed again
      Given the engine could not close the window: "the API server said 403"
      When they open "/jobs/runs/window:f1"
      Then the page says "Not closed"
      And the page says "the API server said 403"
      When the engine refuses with "it is closing: wait for it"
      And they press "Close again"
      Then the page says "it is closing: wait for it"

    Scenario: Times in the engine's words are on the reader's clock
      Given the engine has a freeze standing until 2026-12-26T12:15:00Z
      When they open "/jobs/runs/freeze:f1"
      Then the page says "Frozen until "
      And the page does not say "2026-12-26T12:15:00Z"

    Scenario: So is the reason that one gives for not starting
      Given the engine skipped the nightly: "no start within 60 minutes of 2026-12-24T02:41:00Z"
      When they open "/jobs?tab=runs"
      Then the page says "no start within 60 minutes of Thu, "
      And the page does not say "2026-12-24T02:41:00Z"

    Scenario: A failed one is run again, which is a run of its own
      When they open "/jobs?tab=runs"
      And they follow "Fleet run nightly"
      Then the address is "/jobs/runs/fleet-run:nightly-1"
      And the page says "GitHub says: failure"
      When they press "Run nightly again"
      Then the engine was asked "POST /console/jobs/runs/fleet-run:nightly-1/again {}"
      And the address is "/jobs/runs/fleet-run:nightly-2"

    Scenario: The ended ones are filtered by how they went and by job
      Given the engine ended a window, and released a wave
      When they open "/jobs?tab=runs"
      Then the runs that ended are "Admin window of auth: Ended, Release wave of 2 packages: Ended: 2 of 2 released, Fleet run nightly: Failed"
      When they choose "Failed" as "How it went"
      Then the runs that ended are "Fleet run nightly: Failed"
      When they choose "Release waves" as "Job"
      Then the page says "None went that way."
      When they choose "Any" as "How it went"
      Then the runs that ended are "Release wave of 2 packages: Ended: 2 of 2 released"

    Scenario: A wave that waits is approved on GitHub
      Given the engine has a wave that waits for approval
      When they open "/jobs?tab=runs"
      Then the link "Approve on GitHub" goes to "https://github.com/o/r/actions/runs/9" in a new tab

    Scenario: Nothing ran yet
      Given the engine has no runs
      When they open "/jobs?tab=runs"
      Then the page says "None yet."

    Scenario: A run's page is called what the run is, with its id below
      When they open "/jobs/runs/fleet-run:nightly-1"
      Then the page is headed "Fleet run nightly"
      And the page says "fleet-run:nightly-1"
      And the breadcrumbs are "Home, Jobs, Runs, Fleet run nightly"
      And the whole name "Fleet run nightly" shows over the last breadcrumb

    Scenario: A job that began a release wave leads to the wave
      Given a wave begun from here waits for approval
      When they open "/jobs?tab=start"
      And they follow "Release wave of 2 packages"
      Then the address is "/jobs/runs/wave:w1"

    Scenario: The address of the fleet run that began a wave shows the wave
      Given a wave begun from here waits for approval
      When they open "/jobs/runs/fleet-run:wave-1"
      Then the page is headed "Release wave of 2 packages"

    Scenario: A run that the engine forgets while it is watched is no longer said to go
      Given the nightly is going
      When they open "/jobs/runs/fleet-run:nightly-2"
      Then the page says "Running on GitHub"
      When the engine forgets its runs
      Then the page says "The engine does not have this run."
      And the page does not say "Running on GitHub"

    Scenario: A run the engine no longer lists
      When they open "/jobs/runs/window:old"
      Then the page says "The engine does not have this run."
      And the link "See the runs the engine has" goes to "/jobs?tab=runs"

    Scenario: What holds the engine's deploys is said, until it ends
      Given a wave and its release are under way
      When they open "/jobs?tab=runs"
      Then the page says "Held until what is under way ends"
      And deploys are held by "A release wave approved, A release merging"
      When the wave has ended
      Then nothing is said to hold a deploy
