Feature: What runs, wherever it was started
  The console asks each service what runs there, with the signed-in person's own token, and
  shows it on the landing page and beside the actions of its area, step by step.

  Background:
    Given "dana@example.org" holds the roles "convergence, release"

  Scenario Outline: Work under way is shown where the person is, and moves on by itself
    Given the engine is opening an admin window
    And the engine says it belongs to "<area>"
    When they open "<page>"
    Then the work "Admin window of auth" is "running" at "Open: Container started"
    And the work says "its pod is Pending"
    And the work says "Started by owner@example.org"
    And the work says "fix a client"
    And the work says "Ends by"
    When the window opens
    Then the work "Admin window of auth" is "running" at "Open until 11:00"

    Examples:
      | page      | area        |
      | /         | jobs        |
      | /repositories | repositories |

  Scenario: An area drawn in the console shows its own work step by step
    Given the engine is opening an admin window
    When they open "/"
    Then the link "Details" goes to "/jobs/runs/window:f1"

  Scenario: Another area's work leads to the service's own site
    Given the engine is opening an admin window
    And the engine says it belongs to "repositories"
    When they open "/"
    Then the work's link "Details" goes to "/freezes" on the engine, in a new tab

  Scenario: Another area's page leaves it out
    Given the engine is opening an admin window
    When they open "/repositories"
    Then no other area's work is shown

  Scenario: Work that failed says why, and where to try again
    Given the engine could not close an admin window
    When they open "/"
    Then the work "Admin window of auth" is "failed" at "Not closed"
    And the work says "the API server said 403"
    And the link "Try again" goes to "/jobs/runs/window:f1"

  Scenario: Work that ended stays for a day
    Given the engine ended a freeze 1 hour ago
    When they open "/"
    Then the work "Freeze of auth" is "done" at "Ended"
    And the work says "Ended"

  Scenario: Work that ended longer ago is not shown
    Given the engine ended a freeze 25 hours ago
    When they open "/"
    Then no work is shown

  Scenario: Nor is work that ended at a time nobody kept
    Given the engine ended a freeze before it kept the time
    When they open "/"
    Then no work is shown

  Scenario: A page that is shown again reads again
    Given the engine ended a freeze 1 hour ago
    When they open "/"
    And the page is hidden and shown again
    Then the engine is asked 2 times

  Scenario: A service that shows the person nothing is no failure
    Given the engine answers 403 with '{"refused": "needs-convergence"}'
    When they open "/"
    Then no work is shown

  Scenario Outline: A service that does not answer as it should is named, never passed over
    Given the engine answers <status> with '<body>'
    When they open "/"
    Then the work says "What runs could not be read from convergence"

    Examples:
      | status | body                                                                                             |
      | 500    | oops                                                                                             |
      | 302    |                                                                                                  |
      | 200    | not JSON                                                                                         |
      | 200    | {"format": "operations/2", "operations": []}                                                     |
      | 200    | {"format": "operations/1", "operations": [{"id": "x"}]}                                          |
      | 200    | {"format": "operations/1", "operations": [{"id": "x", "title": "y", "state": "odd", "steps": []}]} |

  Scenario: A service that answers without end is named too
    Given the engine answers with more than a million bytes
    When they open "/"
    Then the work says "What runs could not be read from convergence"

  Scenario: A token the service refuses is said too
    Given the engine does not know the person's token
    When they open "/"
    Then the work says "What runs could not be read from convergence"

  Scenario: The console's own server failing is said too
    When they open "/"
    Then the work says "What runs could not be read from the console's server"

  Scenario: A release wave that waits leads to its approval on GitHub
    Given the engine has a release wave "waiting" at "Waits for approval on GitHub"
    When they open "/"
    Then the work "Release wave of 2 packages" is "waiting" at "Waits for approval on GitHub"
    And the work says "left out: its main moved, so the next wave plans it again"
    And the work's link "Approve on GitHub" goes to its run on GitHub, in a new tab

  Scenario: A release wave that runs leads to its page here
    Given the engine has a release wave "running" at "Approved by Schryer: releasing"
    When they open "/"
    Then the work "Release wave of 2 packages" is "running" at "Approved by Schryer: releasing"
    And the link "Details" goes to "/jobs/runs/wave:w1"

  Scenario: Work that waits for a person is not read again and again
    Given the engine has a release wave "waiting" at "Waits for approval on GitHub"
    When they open "/"
    Then the work "Release wave of 2 packages" is "waiting" at "Waits for approval on GitHub"
    And the engine is asked once, and no more while they look

  Scenario: A link out of the service leads to the service itself
    Given the engine's work links to "https://elsewhere.example.org/x"
    And the engine says it belongs to "repositories"
    When they open "/"
    Then the work's link "Details" goes to "/" on the engine, in a new tab
