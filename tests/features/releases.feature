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

    Scenario Outline: A wave under way is the current one, and the next comes after it
      Given a wave of base and tool is "<state>"
      When they open "/releases"
      Then the waves to come are "Current wave: base and tool; Next wave: shop"
      And the package "tool" says "2 changes wait. Goes in the current wave."
      And the package "shop" says "1 change waits. Goes in the next wave."
      When they open "/releases/tool"
      Then the page says "Goes in the current wave."

      Examples:
        | state   |
        | waiting |
        | running |

    Scenario: A package that the wave left out goes in the next one
      Given a wave of base and tool is "running", and left tool out
      When they open "/releases"
      Then the waves to come are "Current wave: base; Next wave: tool; Wave 2: shop"

    Scenario: What waited only for the current wave goes in the next one, beside what is due already
      Given a wave of tool alone is running
      And shop comes after tool alone
      When they open "/releases"
      Then the waves to come are "Current wave: tool; Next wave: base and shop"

    Scenario: A package that is out already, with a newer change
      Given a wave of tool alone is running
      And tool is out at the version of the wave, with a newer change
      When they open "/releases"
      Then the waves to come are "Next wave: base and tool; Wave 2: shop"

    Scenario: A wave that ended is not the current one
      Given a wave of base and tool is "failed"
      When they open "/releases"
      Then the waves to come are "Next wave: base and tool; Wave 2: shop"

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

    Scenario: Everything that is due goes in one wave, tier after tier
      Given everything that is due goes in one wave
      When they open "/releases"
      Then the waves to come are "Next wave, tier 1: base and tool; Next wave, tier 2: shop"
      And the package "tool" says "2 changes wait. Goes in the next wave, in tier 1."
      And the package "shop" says "1 change waits. Goes in the next wave, in tier 2, after base and tool."

    Scenario: Start shows every package, tier by tier, and leads on to GitHub
      Given everything that is due goes in one wave
      When they open "/releases"
      And they press "Start the release wave"
      And they press "See what goes"
      Then the page says "Release 3 packages, signed with your key?"
      And what goes is "Tier 1: tool Breaking now 1.0.0, base Fixes now 1.0.0; Tier 2: shop New features Not released yet"
      And of tool the changes are in sight: "removed: The old hi, fixed: One bug less"
      And they are not taken anywhere
      When they confirm with "Continue to GitHub"
      Then the engine was asked 'POST /console/jobs/wave.start/start {"values":{},"seen":"ab12"}'
      And they are taken to "https://github.com/login/oauth/authorize?client_id=a&state=s1"
      And the address is "/releases?job=wave.start"

    Scenario Outline: What a wave waits for is said once, <when>
      Given everything that is due goes in one wave
      And the engine still reads the repositories
      When they open "<page>"
      Then the button "<button>" waits, saying "11 of 38 repositories are not read yet."
      And the page says "11 of 38 repositories are not read yet." once
      And the page says "Until every package is read, nobody can say which wave takes what."

      Examples:
        | when                    | page                     | button                 |
        | before Start is pressed | /releases                | Start the release wave |
        | also with its form open | /releases?job=wave.start | See what goes          |

    Scenario: A start that leads nowhere else shows the wave
      Given everything that is due goes in one wave, with no approval here
      When they open "/releases?job=wave.start"
      And they press "See what goes"
      And they confirm with "Continue to GitHub"
      Then the address is "/jobs/runs/wave:w9"
      And the page says "Tier 2: needs tool"

    Scenario: A package goes by itself all the same
      Given everything that is due goes in one wave
      And tool may be released alone
      When they open "/releases/tool"
      Then there is a button "Release tool by itself"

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

  Rule: A wave is approved here, as the person themselves

    Scenario: The press leads to GitHub, which asks them
      Given the wave of tool can be approved here, at "https://github.com/login/oauth/authorize?client_id=a&state=s1"
      When they open "/releases"
      Then the link "Approve on GitHub" goes to "https://github.com/Sustenaut/controlplane/actions/runs/7" in a new tab
      When they press "Approve this wave"
      Then the page says "Release tool 1.1.0, signed with your key?"
      And they are not taken anywhere
      When they confirm with "Continue to GitHub"
      Then the engine was asked 'POST /console/jobs/runs/wave:w1/approve {"sha256":"ab12"}'
      And they are taken to "https://github.com/login/oauth/authorize?client_id=a&state=s1"

    Scenario Outline: No other address is opened
      Given the wave of tool can be approved here, at "<address>"
      When they open "/releases"
      And they press "Approve this wave"
      And they confirm with "Continue to GitHub"
      Then the page says "an address that is not GitHub's"
      And they are not taken anywhere

      Examples:
        | address                                            |
        | https://github.com.example.org/login/oauth/authorize? |
        | https://github.com/login/oauth/authorizes?         |
        | javascript:alert(1)                                |

    Scenario: GitHub sends them back, and they are led on to the wave
      Given the wave of tool can be approved here, at "https://github.com/login/oauth/authorize?client_id=a&state=s1"
      When they open "/releases/approval#code=c1&state=s1"
      Then the address is "/releases/approval"
      And the page is headed "Your approval"
      And the page says "Approving the wave"
      And the engine was given GitHub's code once
      When GitHub has the approval on record
      Then the address is "/jobs/runs/wave:w1"

    Scenario: Their last approval can be looked at again, with GitHub's record
      Given GitHub has the approval on record
      When they open "/releases/approval"
      Then the page says "Approved by dana-gh on GitHub"
      And the page says "Wave w1, "
      And the page says "dana-gh: approved, “Approved in the console”"
      And the link "The wave, step by step" goes to "/jobs/runs/wave:w1"
      And the link "See it on GitHub" goes to "https://github.com/Sustenaut/controlplane/actions/runs/7" in a new tab
      And the engine was given no code
      And there is no link "Apps you authorised at GitHub"

    Scenario: They stay for what they must still do
      Given what they authorise for this approval may still stand
      When they open "/releases/approval#code=c1&state=s1"
      Then the page says "What you authorised may still stand"
      And the address is "/releases/approval"

    Scenario Outline: What came of it is said in words
      Given their last approval was "<state>", saying "<said>"
      When they open "/releases/approval"
      Then the page says "<title>"
      And the page says "<said>"
      And the link "<link>" goes to "https://github.com/Sustenaut/controlplane/actions/runs/7" in a new tab
      And the engine was given no code

      Examples:
        | state    | title                             | said                                  | link              |
        | refused  | Refused.                          | The wave changed. Nothing was approved. | Approve on GitHub |
        | unknown  | It may be approved, or not.       | GitHub did not answer.                | See it on GitHub  |
        | approved | Approved on GitHub                | GitHub does not list it yet.          | See it on GitHub  |

    Scenario: An authorisation that may still stand is theirs to end
      Given their last approval was taken, but may still stand at GitHub
      When they open "/releases/approval"
      Then the page says "What you authorised may still stand"
      And the link "Apps you authorised at GitHub" goes to "https://github.com/settings/apps/authorizations" in a new tab

    Scenario Outline: A code that came to nothing never passes for an earlier approval
      Given their last approval was taken, but may still stand at GitHub
      And the engine answers GitHub's code with <status> "<said>"
      When they open "/releases/approval#code=c1&state=s1"
      Then the page says "<said>"
      And the page says "The engine has no outcome of the approval you just gave at GitHub."
      And the page shows an earlier approval, of "w1"
      And the engine was given GitHub's code once

      Examples:
        | status | said                                   |
        | 409    | There is no approval of yours that waits |
        | 503    | The engine is starting                 |

    Scenario: An answer lost on its way doesn't matter once the engine says how it went
      Given the engine is at work on their approval
      And the engine answers GitHub's code with 502 "The service did not answer as it should."
      When they open "/releases/approval#code=c1&state=s1"
      Then the page says "Approving the wave"
      And the page does not say "The service did not answer"
      When GitHub has the approval on record
      Then the address is "/jobs/runs/wave:w1"
      And the engine was given GitHub's code once

    Scenario: Nor when the look after it failed too
      Given their last approval was taken, but may still stand at GitHub
      And the engine answers GitHub's code with 503 "The engine is starting"
      And the last approval can't be read
      When they open "/releases/approval#code=c1&state=s1"
      Then there is a button "Try again"
      And the page does not say "Approved by dana-gh"
      When the last approval can be read again
      And they press "Try again"
      Then the page shows an earlier approval, of "w1"
      And the page says "The engine has no outcome of the approval you just gave at GitHub."
      And the engine was given GitHub's code once

    Scenario: What came of an older press is shown, and not the newer one's approval
      Given a newer approval of theirs was taken
      When they open "/releases/approval#code=c1&state=s1"
      Then the page says "A newer press took its place."
      And the page does not say "Approved by dana-gh"

    Scenario: A code that came to nothing, with no approval before it
      Given the engine answers GitHub's code with 409 "There is no approval of yours that waits"
      When they open "/releases/approval#code=c1&state=s1"
      Then the page says "There is no approval of yours that waits"
      And the page says "The engine has no outcome of the approval you just gave at GitHub."
      And the page does not say "An earlier approval of yours"
      And the link "Apps you authorised at GitHub" goes to "https://github.com/settings/apps/authorizations" in a new tab
      And the link "See what waits" goes to "/releases"

    Scenario Outline: They said no at GitHub
      When they open "/releases/approval#error=<error>&error_description=Send+money&state=s1"
      Then the address is "/releases/approval"
      And the page says "<said>"
      And the page does not say "Send money"
      And the link "See what waits" goes to "/releases"
      And the engine was given no code

      Examples:
        | error                 | said                                                         |
        | access_denied         | You did not authorise it at GitHub, so nothing was approved. |
        | application_suspended | GitHub did not authorise it, so nothing was approved.        |

    Scenario: What GitHub sent back can't be read
      Given their last approval was taken, but may still stand at GitHub
      When they open "/releases/approval#error=unreadable"
      Then the address is "/releases/approval"
      And the page says "What GitHub sent back can't be read, so nothing was approved here."
      And the page does not say "Approved by dana-gh"
      And the link "Apps you authorised at GitHub" goes to "https://github.com/settings/apps/authorizations" in a new tab
      And the engine was given no code

    Scenario: GitHub's answer at the address it had before is taken too
      Given the wave of tool can be approved here, at "https://github.com/login/oauth/authorize?client_id=a&state=s1"
      When they open "/releases/approved?code=c1&state=s1"
      Then the address is "/releases/approved"
      And the engine was given GitHub's code once
      When GitHub has the approval on record
      Then the address is "/jobs/runs/wave:w1"

    Scenario: Nothing was approved here lately
      When they open "/releases/approval"
      Then the page says "You have approved no wave here since the engine started."
