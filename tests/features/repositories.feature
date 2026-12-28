Feature: Repositories, inside the console
  Every repository, by project, and what is switched on for each, are at /repositories, as the
  engine gives them at /console/repositories.

  Background:
    Given the engine knows auth, pubsec, notes and lab

  Rule: Finding one

    Scenario: Every repository under its project, those in none last
      When they open "/repositories"
      Then the repositories under "pub" are "pubsec"
      And the repositories under "sustenaut" are "auth, notes"
      And the repositories under "In no project" are "lab"
      And the projects are "pub, sustenaut, In no project"
      And the repository "auth" says "Graded, protected, updated nightly and kept in place"
      And the repository "pubsec" says "1.2.0"
      And the repository "notes" says "Private"
      And the repository "notes" says "Updated nightly and merged nightly"
      And the repository "lab" says "Nothing is switched on"

    Scenario: Found by its name or its project
      When they open "/repositories"
      And they type "AUT" as "Find a repository or project"
      Then the projects are "sustenaut"
      And the repositories under "sustenaut" are "auth, notes"
      When they type "auth" as "Find a repository or project"
      Then the repositories under "sustenaut" are "auth"
      When they type "nothing like it" as "Find a repository or project"
      Then the page says "No repository like that."

    Scenario Outline: Only those without something
      When they open "/repositories"
      And they choose "<those>" as "Show"
      Then the repositories shown are "<shown>"
      When they choose "All" as "Show"
      Then the repositories shown are "pubsec, auth, notes, lab"

      Examples:
        | those                                      | shown      |
        | Those without protection                   | notes, lab |
        | Those the nightly doesn't update           | lab        |
        | Those whose update a person merges         | auth       |

    Scenario: An address keeps what was looked for
      When they open "/repositories?find=no&show=unprotected"
      Then the repositories shown are "notes"

    Scenario: The board's grades, each with what took letters off
      When they open "/repositories"
      Then "auth" is graded "Quality: B, Security: A, Delivery: C", overall "C"
      And the "Delivery" of "auth" is explained as "Start at A; The last deploy failed −2; = C"
      And the "Security" of "auth" is explained as "Start at A; = A"
      And "lab" is not graded

    Scenario Outline: Only those of a quality, or worse
      When they open "/repositories"
      And they choose "<quality>" as "Quality"
      Then the repositories shown are "<shown>"

      Examples:
        | quality    | shown               |
        | Any        | pubsec, auth, notes, lab |
        | B or worse | auth, notes         |
        | C or worse | notes               |
        | D or worse | notes               |

    Scenario: None of the worst quality
      When they open "/repositories?quality=E"
      Then the page says "No repository like that."

    Scenario: What the last nightly did, with links
      When they open "/repositories"
      Then the nightly of "auth" is "Nightly failed, Nightly pull request #87"
      And the nightly of "notes" is "Nightly passed, Nightly pull request #5"
      And the nightly of "pubsec" is "Nightly is running, Nightly pull request #100"
      And the nightly of "lab" is ""

    Scenario: Only those whose nightly failed, or left a pull request open
      When they open "/repositories"
      And they choose "Those whose nightly failed" as "Show"
      Then the repositories shown are "auth"
      When they choose "Those with a nightly pull request open" as "Show"
      Then the repositories shown are "pubsec, auth, notes"
      When they choose "C or worse" as "Quality"
      Then the repositories shown are "notes"

    Scenario: An engine older than the page gives no grades and no nightly
      Given the engine gives no grades and no nightly
      When they open "/repositories?show=nightly-failed"
      Then the page says "No repository like that."
      When they choose "All" as "Show"
      Then the repositories shown are "pubsec, auth, notes, lab"
      And the nightly of "auth" is ""

    Scenario: What can't be read is said, beside what can
      Given the engine could not read lab
      When they open "/repositories"
      Then the page says "Sustenaut/lab could not be read"
      And the repositories shown are "pubsec, auth, notes, lab"
      When they open "/repositories/Sustenaut/lab"
      Then the page says "it knows only its settings"

    Scenario: The engine has read none yet
      Given the engine has read no repository
      When they open "/repositories"
      Then the page says "The engine has read no repository yet."

  Rule: One repository

    Scenario: What is switched on, and what main is at
      When they open "/repositories/Sustenaut/auth"
      Then the page is headed "auth"
      And the setting "Main is protected" is "On"
      And the setting "Update merged by the nightly" is "Off"
      And the page says "A person merges it."
      And the page says "sustenaut"
      And the page says "KEYCLOAK_URL"
      And the page says "Main is at abcdef1: Move to the newest Keycloak"

    Scenario: Its grades and its nightly
      When they open "/repositories/Sustenaut/auth"
      Then the page says "Overall: C"
      And the page says "The last deploy failed"
      And the link "Nightly failed" goes to "https://github.com/job/auth"

    Scenario: A repository the board doesn't grade
      When they open "/repositories/Sustenaut/lab"
      Then the page does not say "As the release board grades it"

    Scenario: A package that deploys nothing is merged without a switch
      When they open "/repositories/Sustenaut/notes"
      Then the setting "Update merged by the nightly" is "On"
      And the page says "so this needs no switch"

    Scenario: Where merging applies Terraform, a person merges whatever the switch says
      Given merging pubsec applies Terraform
      When they open "/repositories/Sustenaut/pubsec"
      Then the setting "Update merged by the nightly" is "Off"
      And the page says "A person merges it for now, since merging applies Terraform."

    Scenario: Those whose update a person merges have the ones where it applies Terraform
      Given merging pubsec applies Terraform
      When they open "/repositories?show=by-hand"
      Then the repositories shown are "pubsec, auth"

    Scenario: The earlier changes, in words
      When they open "/repositories/Sustenaut/auth"
      Then the earlier changes are
        | said                                                                              |
        | A variable's value or name                                                        |
        | Kept in place by the engine: off → on                                             |
        | Project: none → sustenaut; Updated by the nightly: off → on                       |
        | Taken off the list                                                                |
        | Put on the list; Project: none → old; Graded on the board: off → on               |
        | Project: old → none                                                               |

    Scenario: A repository nobody changed lately
      When they open "/repositories/Sustenaut/pubsec"
      Then the page says "None lately."

    Scenario: The history can't be read
      Given the engine could not read the history
      When they open "/repositories/Sustenaut/auth"
      Then the page says "The history of state.json could not be read"
      And the setting "Main is protected" is "On"

    Scenario: Its jobs, with the repository filled in, and its runs
      Given a run about auth is going, and one ended
      When they open "/repositories/Sustenaut/auth"
      Then the runs about it are "Deploy auth, Check auth"
      When they press "Deploy a unit"
      Then the button "Deploy it" can be pressed
      When they press "Not now"
      Then the button "Deploy a unit" can be pressed

    Scenario: One that nobody knows
      When they open "/repositories/Sustenaut/nothing"
      Then the page says "There is no repository called Sustenaut/nothing."

  Rule: Changing what is switched on

    Background:
      Given the engine can change the settings

    Scenario: The exact change is shown, and only the press after it starts it
      When they open "/repositories/Sustenaut/auth"
      And they press "Change the settings"
      Then the field "Project" still holds "sustenaut"
      And the field "Main is protected" still holds "on"
      And the field "Update merged by the nightly" still holds "off"
      When they choose "None" as "Project"
      And they type "It stands alone" as "Why"
      And they press "Show the change"
      Then the page says "Project: sustenaut → none"
      And the page says "It merges itself once its checks pass."
      When they confirm with "Change it"
      Then the page is headed "Settings of auth"
      And the settings asked for are '{"repository":"Sustenaut/auth","project":"-","name":"","protect":"on","queue":"off","reason":"It stands alone"}'

    Scenario: Left at the question, everything filled in stays
      When they open "/repositories/Sustenaut/auth?job=repositories.settings"
      And they choose "None" as "Project"
      And they type "It stands alone" as "Why"
      And they press "Show the change"
      And they confirm with "Cancel"
      Then the dialog is gone
      And the field "Project" still holds "-"
      And the field "Why" still holds "It stands alone"
      And no settings were asked for

    Scenario Outline: The engine says no to <what>
      Given the engine says no to <what>: "Nothing would change"
      When they open "/repositories/Sustenaut/auth?job=repositories.settings"
      And they type "To see" as "Why"
      And they press "Show the change"
      And they answer the question, if there is one
      Then the page says "Nothing would change"
      And the field "Why" still holds "To see"

      Examples:
        | what         |
        | the question |
        | the start    |

    Scenario: From Jobs, the choices open with what the chosen repository has
      When they open "/jobs?tab=start&job=repositories.settings"
      Then the field "Main is protected" waits for the one above
      When they choose "auth" as "Of"
      Then the field "Main is protected" still holds "on"
      When they choose "Off" as "Main is protected"
      And they choose "notes" as "Of"
      Then the field "Main is protected" still holds "off"
      When they choose "auth" as "Of"
      Then the field "Main is protected" still holds "on"

    Scenario: A change is cancelled while its pull request is open
      Given a change of the settings of auth waits for its checks
      When they open "/repositories/Sustenaut/auth"
      And they press "Cancel this change"
      Then the page says "Cancelling: its pull request is being closed"

  Rule: Putting an earlier change back

    Background:
      Given the engine can change the settings

    Scenario Outline: Only what that change made
      Given the latest change was from <before> to <after>
      When they open "/repositories/Sustenaut/auth"
      And they press "Put back"
      Then the field "Project" still holds "<project>"
      And the field "New project" still holds "<name>"
      And the field "Main is protected" still holds "<protect>"
      And the field "Why" still holds "Put back: Change 7"
      And the page says "What the engine keeps in place, and the variables, stay as they are."

      Examples:
        | before                                  | after                                          | project   | name | protect |
        | "sustenaut board govern deploy"         | "sustenaut board protect govern deploy"        | sustenaut |      | off     |
        | "- board protect govern deploy"         | "sustenaut board protect govern deploy"        | -         |      | on      |
        | "pub board protect govern"              | "sustenaut board protect govern deploy"        | pub       |      | on      |
        | "gone board protect govern deploy"      | "sustenaut board protect govern deploy"        | +         | gone | on      |

    Scenario Outline: Nothing to put back
      Given the latest change was from <before> to <after>
      When they open "/repositories/Sustenaut/auth"
      Then the page says "Change 7"
      And there is no button "Put back"

      Examples:
        | before                                  | after                                   |
        | "sustenaut board protect govern"        | "sustenaut board protect govern deploy" |
        | "sustenaut board protect govern deploy" | "sustenaut board govern deploy"         |

    Scenario: Not offered while the engine can't take it
      Given the latest change was from "- board" to "sustenaut board"
      And the engine can't change the settings now
      When they open "/repositories/Sustenaut/auth"
      Then the page says "Change 7"
      And there is no button "Put back"
