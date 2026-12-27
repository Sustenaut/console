Feature: Releases, inside the console
  Every package, what waits to be released and which wave would take it are at /releases, as the
  engine gives them at /console/releases. The jobs there are the ones of the Jobs area, each with
  what the page knows already filled in.

  Background:
    Given base, tool and shop wait to be released, and rest does not

  Rule: What goes next

    Scenario: The waves to come, and every package with those that go first on top
      When they open "/releases"
      Then the waves to come are "Next wave: base and tool; Wave 2: shop"
      And the packages shown are "tool, base, shop, rest"
      And the package "tool" says "2 changes wait. Goes in the next wave."
      And the package "shop" says "1 change waits. Goes in wave 2, after base and tool."
      And the package "shop" says "Not released yet"
      And the package "rest" says "Nothing waits"

    Scenario: Found by name, and only those with something to release
      When they open "/releases"
      And they choose "Those with something to release" as "Show"
      Then the packages shown are "tool, base, shop"
      When they type "SHO" as "Find a package"
      Then the packages shown are "shop"
      When they type "nothing like it" as "Find a package"
      Then the page says "No package like that."

    Scenario: An address keeps what was looked for
      When they open "/releases?find=e&show=waiting"
      Then the packages shown are "base"
      When they choose "All" as "Show"
      Then the packages shown are "base, rest"

    Scenario: Everything is released
      Given everything is released
      When they open "/releases"
      Then the page says "Every change is released."

    Scenario: Packages that share a repository are released by hand
      Given core and cli are packages of one repository, and core has a change
      When they open "/releases"
      Then the page says "What waits is released by hand."
      And the package "core" says "1 change waits. Released by hand."

    Scenario: What can't be read is said, and no wave is promised
      Given the engine could not read tool
      When they open "/releases"
      Then the page says "Sustenaut/tool could not be read"
      And the package "shop" says "Nobody can say which wave yet"

    Scenario: Nothing is called released while a package can't be read
      Given everything is released
      And the engine could not read tool
      When they open "/releases"
      Then the page says "Sustenaut/tool could not be read"
      And the page does not say "Every change is released."
      When the engine has read tool
      Then the page says "Every change is released."

    Scenario: A wave holds only so many packages
      Given the next wave is full without tool
      When they open "/releases"
      Then the package "tool" says "Goes in wave 2."

    Scenario: Packages that wait for each other
      Given base and tool wait for each other
      When they open "/releases"
      Then the package "base" says "Goes in no wave: it comes after tool, and packages there wait for each other"

    Scenario: The engine has read no package
      Given the engine has read no package
      When they open "/releases"
      Then the page says "The engine has read no package yet."
      And the page does not say "Every change is released."

  Rule: Starting the next wave

    Scenario: From the list, and its run is followed
      When they open "/releases"
      And they press "Run wave now"
      Then the address is "/releases?job=fleet-run.wave"
      When they press "Not now"
      Then the address is "/releases"
      When they press "Run wave now"
      And they press "Run it now"
      And they confirm with "Run it now"
      Then the address is "/jobs/runs/fleet-run:wave-1"

    Scenario: A wave that waits for approval shows above the packages
      Given the wave of tool waits for approval
      When they open "/releases"
      Then the page says "Waits for approval on GitHub"

    Scenario: What waits is read again when a wave ends
      Given the wave of tool waits for approval
      When they open "/releases"
      Then the package "tool" says "2 changes wait"
      When the wave ends, and tool is released
      Then the package "tool" says "Nothing waits"

  Rule: One package

    Scenario: The changes that wait, and the runs about it
      Given the wave of tool waits for approval
      When they open "/releases"
      And they follow "tool"
      Then the address is "/releases/tool"
      And the breadcrumbs are "Home, Releases, tool"
      And the "Changes that wait" are "added: Say hello with hi, fixed: One bug less"
      And the page says "Released: 1.0.0"
      And the page says "Waits for approval on GitHub"
      And the runs that ended are "Publish 1.0.0 of tool again: Done"

    Scenario Outline: How publishing its newest version went, with the run
      Given publishing tool is "<state>"
      When they open "/releases/tool"
      Then the page says "Publishing 1.0.0 <said>."
      And the link "Its run of wheel.yml" goes to "https://github.com/Sustenaut/tool/actions/runs/5" in a new tab

      Examples:
        | state   | said       |
        | running | is running |
        | done    | is done    |
        | failed  | failed     |

    Scenario: Publishing that was only just asked for has no run to go to yet
      Given publishing tool has no run yet
      When they open "/releases/tool"
      Then the page says "Publishing 1.0.0 is running."
      And there is no link "Its run of wheel.yml"

    Scenario: Publishing that ends shows by itself
      Given publishing tool is "running"
      When they open "/releases/tool"
      And publishing tool is "done"
      Then the page says "Publishing 1.0.0 is done."

    Scenario: The list says which package is released but could not be published
      Given publishing tool is "failed"
      When they open "/releases"
      Then the package "tool" says "Publishing 1.0.0 failed"

    Scenario: A version is published again, of this package alone
      When they open "/releases/tool"
      And they press "Publish a Python release again"
      Then "Of" offers "tool"
      And "Version" offers "1.0.0, 0.9.0"
      When they press "Not now"
      Then the address is "/releases/tool"

    Scenario: A package that goes in the next wave is released by itself
      Given a wave may be of tool alone
      When they open "/releases/tool"
      And they press "Release tool by itself"
      Then "Release" offers "tool"
      When they press "Run it now"
      And they confirm with "Run it now"
      Then the wave asked for is of "tool"

    Scenario: The next wave is of every package, or of one
      Given a wave may be of tool alone
      When they open "/releases"
      And they press "Run wave now"
      Then "Release" offers "every package that is due, base, tool"

    Scenario: A package with no job and nothing that waits
      When they open "/releases/rest"
      Then the page says "Nothing waits to be released"
      And there is no button "Publish a Python release again"
      And the page says "None yet."

    Scenario: Internal changes are shown apart, and are nothing to release by themselves
      Given tool and rest have internal changes too
      When they open "/releases/tool"
      Then the "Internal changes" are "internal: Newer tools"
      And the page says "These go with them."
      When they open "/releases/rest"
      Then the page says "Nothing waits to be released"
      And the page says "which are not released alone"

    Scenario Outline: A run that names a repository of several packages is about the one its jobs are of
      Given core and cli are packages of one repository, and core has a change
      When they open "/releases/<package>"
      Then the page says "<said>"

      Examples:
        | package | said                           |
        | cli     | Publish 1.0.0 of several again |
        | core    | None yet.                      |

    Scenario: There is no such package
      When they open "/releases/nothing"
      Then the page says "There is no package called nothing."
