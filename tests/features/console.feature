Feature: The console, one place to run the platform from
  Every action a person may use is one click or one search away, whatever service does it. The
  sidebar, the search and the pages come from the areas' own lists.

  Scenario: The landing page shows what a person can do, by area
    Given "dana@example.org" holds the roles "convergence, observability"
    When they open "/"
    Then the page is headed "What do you want to do?"
    And the sidebar lists "Jobs, Approvals, Services, Releases, Repositories, Health, Access"
    And the link "Open an admin window" goes to "/jobs?tab=start&job=window.open"
    And the link "Start a job" goes to "/jobs?tab=start"

  Scenario: What the console can't read is never called clear
    Given "dana@example.org" holds the roles "convergence, observability"
    When they open "/"
    Then the page says "The console can't read these yet"
    And the link "Signals that are open" goes to "https://signals.example.org/" in a new tab
    And the page does not say "Nothing needs you"

  Scenario: A person with none of the watched areas is told so
    Given "dana@example.org" holds the roles ""
    When they open "/"
    And they press "Notifications"
    Then the page says "No page of yours has anything that waits for you."

  Scenario: An area's page shows every action there, and what a blocked one needs
    Given "dana@example.org" holds the roles "notebooks"
    When they open "/workspace"
    Then the page is headed "Workspace"
    And the breadcrumbs are "Home, Workspace"
    And the page says "Needs the role estimate"

  Scenario: Going to an area changes the page in place, and Back returns
    Given "dana@example.org" holds the roles "convergence"
    When they open "/"
    And they follow "Jobs" in the sidebar
    Then the page is headed "Jobs"
    And the address is "/jobs"
    And the window is titled "Jobs · Sustenaut"
    And the page has the focus
    When they go back
    Then the page is headed "What do you want to do?"

  Scenario: The logo leads to the landing page
    Given "dana@example.org" holds the roles "convergence"
    When they open "/services"
    And they follow "Sustenaut, to the landing page"
    Then the page is headed "What do you want to do?"

  Scenario: Following the link to the page already shown changes nothing
    Given "dana@example.org" holds the roles "convergence"
    When they open "/services"
    And they follow "Services" in the sidebar
    Then the page is headed "Services"
    And the browser's history has not grown

  Scenario: A link pressed with Ctrl is the browser's
    Given "dana@example.org" holds the roles "convergence"
    When they open "/"
    And they press Ctrl and follow "Services" in the sidebar
    Then the page is headed "What do you want to do?"

  Scenario: Finding an action by a word that is not in its name
    Given "dana@example.org" holds the roles "convergence, release"
    When they open "/"
    And they search for "sign off" and press Enter
    Then the address is "/approvals"
    When they search for "board" and press Enter
    Then "https://releases.example.org/" opens in a new tab

  Scenario Outline: An address that is no page for this person
    Given "dana@example.org" holds the roles "notebooks"
    When they open "<path>"
    Then the page is headed "No such page"

    Examples:
      | path       |
      | /nowhere   |
      | /approvals |

  Scenario: The sidebar stays as the person left it
    Given "dana@example.org" holds the roles "convergence"
    When they open "/"
    And they press "Show only the sidebar's icons"
    And they load the page again
    Then there is a button "Hide the sidebar"

  Scenario: A browser that stores nothing still has a sidebar
    Given "dana@example.org" holds the roles "convergence"
    And their browser refuses to store anything
    When they open "/"
    And they press "Show only the sidebar's icons"
    Then there is a button "Hide the sidebar"

  Scenario: An action's whole row is its link
    Given "dana@example.org" holds the roles "observability"
    When they open "/health"
    Then the row of "See open signals" is one link, named by its title and told by its help

  Scenario: Dark mode is a press away, and stays
    Given "dana@example.org" holds the roles "convergence"
    When they open "/"
    Then dark mode is off, as their device is
    When they press the dark mode switch
    Then dark mode is on, by their choice
    When they load the page again
    Then dark mode is on, by their choice
    When they press the dark mode switch
    Then dark mode is off, as their device is

  Scenario: Until the person chooses, the console is as their device
    Given "dana@example.org" holds the roles "convergence"
    And their device is dark
    When they open "/"
    Then dark mode is on, as their device is
    When their device turns light
    Then dark mode is off, as their device is

  Scenario: Light on a dark device
    Given "dana@example.org" holds the roles "convergence"
    And their device is dark
    When they open "/"
    And they press the dark mode switch
    Then dark mode is off, by their choice

  Scenario: A browser that stores nothing still has dark mode
    Given "dana@example.org" holds the roles "convergence"
    And their browser refuses to store anything
    When they open "/"
    And they load the page again
    And they press the dark mode switch
    Then dark mode is on, by their choice

  Scenario: On a phone the sidebar opens over the page and closes once followed
    Given "dana@example.org" holds the roles "convergence"
    And they are on a phone
    When they open "/"
    And they press "Show the sidebar"
    And they follow "Services" in the sidebar
    Then the page is headed "Services"
    And there is a button "Show the sidebar"

  Scenario: The account menu says who is signed in, and signs them out
    Given "dana@example.org" holds the roles "convergence, release"
    When they open "/"
    And they press "Account"
    Then the page says "dana@example.org"
    And the page says "convergence, release"
    And the link "Sign out" goes to "/oauth2/sign_out?rd=%2F"

  Scenario: A sign-in that ended says so, and comes back to the same page
    Given nobody is signed in
    When they open "/services"
    Then the page is headed "You are signed out"
    And the link "Sign in again" goes to "/oauth2/start?rd=%2Fservices"

  Scenario Outline: A server that does not say who is signed in
    Given the server <fails>
    When they open "/"
    Then the page is headed "The console could not find out who you are"
    And the link "Try again" goes to "/"

    Examples:
      | fails              |
      | answers with a 502 |
      | can't be reached   |
