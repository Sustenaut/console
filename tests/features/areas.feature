Feature: Area packages, each on its own
  An area says what can be done there and nothing about any other. Only the contract is shared, so
  an area can be changed, moved or left out alone.

  Scenario: The areas in this build are sound
    When the console's own areas are checked
    Then there are no problems

  Scenario: Mistakes in an area are named
    Given an area "api" with the action "other.look"
    And an area "health" with the action "health.look", watching "health.gone"
    And an area "health" with the action "health.look"
    And an area "team" with the action "team.look" in the console
    When the areas are checked
    Then the problems are
      | "api" can't be an area's key: it is its address        |
      | The action "other.look" must start with "api."         |
      | "health" watches "health.gone", which is no action of its own |
      | Two areas have the key "health"                        |
      | Two actions have the id "health.look"                  |
      | "team" has pages of its own in the console, so it needs a service |

  Scenario: An instance without a site has none of its actions
    Given the instance has the sites "engine"
    When a person holding "" looks for an action on "engine"
    Then they are offered "odd.open"
    When a person holding "" looks for an action on "notes"
    Then they are offered ""

  Scenario: An area drawn in the console goes with the site that does its work
    Given the instance has the sites "convergence"
    When a person looks for the area "access"
    Then its actions are inside the console

  Scenario: Without that site the area is not there
    Given the instance has the sites "engine"
    When a person looks for the area "access"
    Then they are offered ""

  Scenario: A site named like an object's own property is no site
    Given the instance has the sites ""
    When a person holding "" looks for an action on "constructor"
    Then they are offered ""

  Scenario: A blocked action names every role that would do
    Given the instance has the sites "engine"
    When a person holding "" looks for an action for the roles "a, b, c"
    Then it is blocked, saying "Needs the role a, b or c"

  Scenario: An area reaches the contract, the jobs and nothing else of the console, and the frame nothing of it
    When the packages' imports are read
    Then every area package imports only "@console/contract, @console/contract/fresh, @console/jobs, @sustenaut/pgraph, @sustenaut/pgraph/draw, @sustenaut/ui, react"
    And the jobs package imports only "@console/contract, @console/contract/fresh, @sustenaut/ui, react"
    And the contract package imports only "@sustenaut/frame, @sustenaut/frame/fresh"
    And the frame package imports only "@sustenaut/ui, react, node:crypto, node:fs, node:http, node:path"
    And every area package is in the console
