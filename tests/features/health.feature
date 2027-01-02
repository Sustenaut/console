Feature: Health, inside the console
  What is wrong now, since when and what brings it back are at /health, as observability gives them
  at /console/health. The jobs that bring a service back are the engine's own.

  Background:
    Given notifier is down and its database was not backed up, and storage has old errors
    And the engine can check and heal notifier

  Rule: What is wrong now

    Scenario: A service with a problem, the worst first
      When they open "/health"
      Then the services under "Wrong now" are "notifier, storage"
      And "notifier" is "Critical", for "It does not answer"
      And "notifier" says "and 1 less serious"
      And "storage" is "Warning", for "Errors in its log"
      And the page does not say "There may be more"

    Scenario: Only what is sure is called fine
      Given nothing is wrong
      When they open "/health"
      Then the page says "Nothing is wrong. The rules last ran"

    Scenario Outline: What can't be known is said, and never called fine
      Given nothing is wrong
      And <what>
      When they open "/health"
      Then the page says "No problem is known, but there may be one:"
      And the page says "<said>"
      And the page does not say "Nothing is wrong"

      Examples:
        | what                                     | said                                                  |
        | BigQuery did not answer observability    | BigQuery didn't answer.                               |
        | storage did not answer observability     | so is whether the rules ran.                          |
        | the rules never said that they ran       | The rules have not said yet that they ran.            |
        | the rules ran hours ago                  | Nothing was checked since.                            |
        | the rule "slow_pages" could not run      | so this is not watched: Pages that are slow. (no such table) |

    Scenario: What is missing is said beside what is wrong
      Given BigQuery did not answer observability
      When they open "/health"
      Then the page says "There may be more than is shown here:"
      And the services under "Wrong now" are "notifier, storage"

    Scenario: Something wrong with the watching itself, a note, and what is over
      Given the rules don't run, a note about docs, and a problem of auth that ended
      When they open "/health"
      Then the page says "Something is wrong with the watching itself."
      And "The watching itself" says "Start the evaluator's job again."
      And the link "Open observability" goes to "/health/observability"
      And the services under "Good to know" are "docs"
      And "Ended in the last day" says "for 25 min"
      And the services under "Ended in the last day" are "auth"

    Scenario Outline: How long a problem took
      Given a problem of auth that took <minutes> minutes
      When they open "/health"
      Then "Ended in the last day" says "for <said>"

      Examples:
        | minutes | said        |
        | 0       | 1 min       |
        | 200     | 3 h 20 min  |
        | 4320    | 3 days      |

    Scenario: A problem that is about no service still has a page
      Given a problem of "Sustenaut/pub-docs", which is no service
      When they open "/health"
      And they follow "Sustenaut/pub-docs"
      Then the page is headed "Sustenaut/pub-docs"
      And the page says "No job here reaches it"

  Rule: One service, and the way back

    Scenario: What is wrong with it, and what brings it back
      When they open "/health"
      And they follow "notifier"
      Then the address is "/health/notifier"
      And the breadcrumbs are "Home, Health, notifier"
      And the page says "It does not answer"
      And the page says "What brings it back: Check its needs, then heal it."
      And the evidence is "Checks failed: 5; Log: https://logs.example.org/notifier"
      And the page does not say "sender_prefix"

    Scenario: The engine's own jobs for it, and no other service's
      When they open "/health/notifier"
      Then the jobs offered are "Check its needs, Heal what is missing"
      When they press "Heal what is missing"
      Then the address is "/health/notifier?job=needs.heal"
      And the form asks "Units" with "app, worker"
      When they press "Not now"
      Then the address is "/health/notifier"

    Scenario: What was measured, against where the rule draws its line
      When they open "/health/notifier"
      Then the chart "Failed checks, against 3" has 4 points
      When they point at the middle of the chart
      Then the chart says "5"
      When they point away from the chart
      Then the page says "Highest: 5"

    Scenario Outline: A chart that is not there
      Given the chart is answered with <what>
      When they open "/health/notifier"
      Then the page says "<said>"

      Examples:
        | what          | said                                 |
        | nothing in it | Nothing was measured around it.      |
        | a refusal     | BigQuery didn't answer.              |

    Scenario: A problem too young for a chart
      Given the chart is answered with no such signal
      When they open "/health/notifier"
      Then the page says "Checks failed"
      And there is no chart, and nothing is said about it

    Scenario: What happened, problems and runs in one list
      Given notifier was healed after an earlier problem
      When they open "/health/notifier"
      Then what happened is
        | Began: It does not answer                    |
        | Ended: It does not answer after 3 h 20 min   |
        | Heal notifier: Healed                        |
        | Started: Heal notifier by dana@example.org   |
        | Began: It does not answer                    |
        | Began: Its database was not backed up        |
      And the link "Started: Heal notifier" goes to "/jobs/runs/heal:1"

    Scenario Outline: Who was told of what is wrong
      Given Slack is <state> of what is wrong with notifier
      When they open "/health/notifier"
      Then the page says "Who was told: <said>"
      And the page does not say "iLert"

      Examples:
        | state    | said                                                    |
        | told     | Slack,                                                  |
        | left_out | Nobody in Slack: the notifier is set not to post this. |
        | not_told | Slack has not been told.                                |
        | unknown  | It is not known whether Slack was.                      |

    Scenario: What pages a phone says so, and not that anyone answered
      Given what is wrong with notifier pages a phone
      When they open "/health/notifier"
      Then the page says "Cloud Monitoring pages through iLert for most incidents like this, but for a few senders it is set not to."

    Scenario Outline: What happened says what Slack was told
      Given an earlier problem of notifier, its start <start> and its end <end>
      When they open "/health/notifier"
      Then the page says "Began: It does not answer <began>"
      And the page says "Ended: It does not answer after 3 h 20 min; <ended>"

      Examples:
        | start    | end      | began                      | ended                      |
        | told     | told     | Slack was told 3 min later | Slack was told 2 min later |
        | left_out | not_told | not one for Slack          | Slack has not been told    |

    Scenario: What is no longer known of Slack is said once
      Given an earlier problem of notifier, its start unknown and its end unknown
      When they open "/health/notifier"
      Then the page says "For some of these it is not known whether Slack was told"

    Scenario: What Slack was told can't be read
      Given what Slack was told can't be read
      When they open "/health/notifier"
      Then the page says "Whether Slack was told could not be read."

    Scenario: That is no matter where nothing was wrong
      Given what Slack was told can't be read
      When they open "/health/auth"
      Then the page says "Nothing in the last 30 days."

    Scenario: A run that stopped without a word
      Given a heal of notifier stopped without saying at what
      When they open "/health/notifier"
      Then the page says "Heal notifier: stopped"

    Scenario: A run that is going is shown where it brings something back
      Given notifier is being healed
      When they open "/health/notifier"
      Then the page says "1 of 2 needs looked at"

    Scenario: Seeing is one role, restoring another
      Given they hold the role "observability" alone
      When they open "/health/notifier"
      Then the page says "Restoring needs the role convergence."
      And the page says "The engine's runs are not here: they need the role convergence."

    Scenario: Nothing is said to have happened only when everything was read
      Given they hold the role "observability" alone
      When they open "/health/auth"
      Then the page says "Nothing is wrong with it."
      And the page says "The engine's runs are not here: they need the role convergence."
      And the page does not say "Nothing in the last 30 days."

    Scenario: The engine's own trouble is told in its words
      Given the engine can't say which jobs there are: "The clone of state.json is gone."
      When they open "/health/notifier"
      Then the page says "The clone of state.json is gone."
      And the page says "The engine's runs could not be read."
      And the page does not say "The engine offers no job for it."

    Scenario: A service that nothing is wrong with
      When they open "/health/auth"
      Then the page says "Nothing is wrong with it."
      And the page says "The engine offers no job for it."
      And the page says "Nothing in the last 30 days."

    Scenario: What can't be known of one service is said there too
      Given BigQuery did not answer observability
      When they open "/health/auth"
      Then the page says "No problem is known, but there may be one:"
      And the page says "Some of its problems may be missing"
      And the page does not say "Nothing is wrong with it."
      And the page does not say "Nothing in the last 30 days."

    Scenario: With the watching broken, no service is called fine
      Given the rules don't run, a note about docs, and a problem of auth that ended
      When they open "/health/data"
      Then the page says "Something is wrong with the watching itself."
      And the page does not say "Nothing is wrong with it."

    Scenario: The service that does the watching shows what is wrong with that
      Given the rules don't run, a note about docs, and a problem of auth that ended
      When they open "/health/observability"
      Then the page says "The rules don't run"
      And the page says "What brings it back: Start the evaluator's job again."

    Scenario: A problem of several days has its days on the chart
      Given the chart is of four days
      When they open "/health/notifier"
      Then the chart's ends name their days

    Scenario Outline: A name that nothing is known of
      When they open "<path>"
      Then the page says "Nothing is known of <name>"

      Examples:
        | path          | name |
        | /health/nope  | nope |
        | /health/%zz   | %zz  |

  Rule: What was promised, and what was recorded

    Scenario: Each service, those that are down first
      When they open "/health?tab=slas"
      Then the SLAs are
        | notifier | Down since     | Expected back within 20 min. 1 outage recorded in 30 days, of 30 min. Against the time: 1 took longer. How long a deploy of it takes is not measured. When its site doesn't answer, that is noticed within 10 min. When app or e2e goes silent, that is noticed within 5 min. Nobody watches whether batch goes silent. |
        | auth     | Answered       | Expected back within 20 min. 2 outages recorded in 30 days, 1 h 12 min together, the longest 40 min. Against the time: 2 took longer. How long a deploy of it takes is not measured. When its site doesn't answer, that is noticed within 10 min. |
        | data     | Did not answer | Expected back within 20 min. 1 outage recorded in 30 days, of 5 min. Against the time: 1 back in time. How long a deploy of it takes is not measured. When its site doesn't answer, that is noticed within 10 min. |
        | storage  | No outage now | Expected back within 20 min. No outage recorded in 30 days. How long a deploy of it takes is not measured. When its site doesn't answer, that is noticed within 10 min. |
        | worker   |                | When queue goes silent, that is noticed within 10 min. |
      And the page says "how soon a service is expected back"
      And the link "review" goes to "https://review.example.org/" in a new tab

    Scenario: The tab is one of two, and each has its address
      When they open "/health"
      And they open the tab "SLAs"
      Then the address is "/health?tab=slas"
      And the page says "notifier"

    Scenario: Nothing is called fine while the outages are not known
      Given BigQuery did not answer observability about the SLAs
      When they open "/health?tab=slas"
      Then the page says "which outages there were is not known now"
      And the page does not say "No outage"
      And the page does not say "nswered"
      And the page says "that is noticed within 10 min"

    Scenario: No service is configured yet
      Given observability has no services yet
      When they open "/health?tab=slas"
      Then the page says "No service has an SLA here."

    Scenario: One service has its own on its page
      When they open "/health/auth"
      Then its outages are "40 min Took longer, 32 min Took longer"
      And the page says "Tier: tight"

    Scenario: An outage that lasts is counted so far, and only the newest are listed
      Given notifier had 12 outages
      When they open "/health/notifier"
      Then the page says "12 outages recorded in 30 days"
      And the page says "and 2 before"

    Scenario: An outage that lasts while the site answers: both are said
      Given notifier answers the probe though its outage lasts
      When they open "/health/notifier"
      Then the page says "Down since"
      And the page says "Answered"
      And its outages are "30 min so far Can't be told"
      And the page says "Against the time: 1 can't be told."

    Scenario Outline: An outage whose end nobody recorded is counted, with no length and not as lasting
      Given nobody said that the last <n> outages of auth ended
      When they open "/health/auth"
      Then the page says "<said>"
      And its outages are "<each>"
      And the page does not say "Down since"

      Examples:
        | n | said                                                                                    | each                             |
        | 1 | 2 outages recorded in 30 days, one of 40 min. How long 1 of them lasted was not recorded. | 40 min Took longer, its end was not recorded Can't be told |
        | 2 | 2 outages recorded in 30 days. How long they lasted was not recorded.                     | its end was not recorded Can't be told, its end was not recorded Can't be told |

    Scenario: Each outage is held against the time, and one that lasts only once it is past it
      Given notifier's outages were "so far, 10, 12, 20, 21" minutes long
      When they open "/health/notifier"
      Then the page says "Expected back within 20 min."
      And the page says "Against the time: 1 back in time, 1 took longer, 2 can't be told."
      And its outages are "15 min so far, 10 min Back in time, 12 min Can't be told, 20 min Can't be told, 21 min Took longer"

    Scenario: No time is made up where nobody has said one
      Given nobody has said how soon notifier is expected back
      When they open "/health/notifier"
      Then the page says "1 outage recorded in 30 days"
      And the page does not say "Expected back"
      And the page does not say "Against the time"

    Scenario: What is no service has no SLA to show
      Given a problem of "Sustenaut/pub-docs", which is no service
      When they open "/health/Sustenaut/pub-docs"
      Then the page says "No job here reaches it"
      And the page does not say "Its SLA"

    Scenario: The rest of a service's page stands without its SLA
      Given the SLAs are refused with "Try again in a moment."
      When they open "/health/notifier"
      Then the page says "Try again in a moment."
      And the page says "It does not answer"

  Rule: What a deploy or a going back leaves of the time for restoring

    Scenario Outline: The longest against the half that is for restoring: <how>
      Given notifier's deploys took "<deploys>" and its goings back "<returns>" minutes
      When they open "/health/notifier"
      Then the page says "Of the 10 min for restoring it, <said>"
      And the page says "<left>"
      And the page <marks> "Little time left"

      Examples:
        | how                                       | deploys   | returns | said                                                | left                                                   | marks        |
        | goings back, though a deploy took longer  | 2, 9, 3   | 1, 2    | the longest of the last 2 goings back took 2 min, on | That leaves 8 min to notice the call and start it.     | does not say |
        | no going back yet                         | 2, 4, 3   |         | the longest of the last 3 deploys took 4 min, on     | start it. No going back among its last deploys was timed. | does not say |
        | less than half is left                    | 6         |         | the only deploy timed took 6 min, on                 | That leaves 4 min to notice the call and start it.     | says         |
        | nothing is left                           | 2, 12     |         | the longest of the last 2 deploys took 12 min, on    | That leaves no time to start it.                       | says         |

    Scenario Outline: A wait is said where it is most of it, and long enough to matter
      Given notifier's longest deploy took <n> minutes, <waited> of them before it began
      When they open "/health/notifier"
      Then the page says "took <n> min"
      And the page <says> "(<waited> min of that before it began to roll out)"

      Examples:
        | n  | waited | says         |
        | 12 | 8      | says         |
        | 12 | 5      | does not say |
        | 1  | 1      | does not say |

    Scenario: A service's page says how many were timed, and what is in no number
      Given notifier's deploys took "2, 4, 3" and its goings back "1" minutes
      And 1 deploy and 2 goings back of notifier failed
      When they open "/health/notifier"
      Then the page says "Timed: 3 deploys, half of them within 3 min; 1 deploy that failed; 1 going back; 2 goings back that failed."
      And the page says "A mended version needs its tests and a merge first"

    Scenario: The tab has the line for each service
      Given notifier's deploys took "2, 4, 3" and its goings back "" minutes
      When they open "/health?tab=slas"
      Then the page says "the longest of the last 3 deploys took 4 min"
      And the page says "How long a deploy of it takes is not measured."

    Scenario Outline: A going back that failed is said on the tab too: <how>
      Given notifier's deploys took "<deploys>" and its goings back "<returns>" minutes
      And 0 deploys and <failed> goings back of notifier failed
      When they open "/health?tab=slas"
      Then the page says "<said>"
      And the page does not say "No going back among"

      Examples:
        | how                 | deploys | returns | failed | said                                                                                             |
        | the only one        | 2, 4    |         | 1      | to notice the call and start it. A going back among its last deploys failed.                     |
        | beside one that did | 2, 4    | 1       | 2      | to notice the call and start it. 2 goings back among its last deploys failed.                    |
        | and no deploy timed |         |         | 1      | None of its last deploys was timed. A going back among its last deploys failed.                  |

    Scenario: None was timed
      Given notifier's deploys took "" and its goings back "" minutes
      When they open "/health/notifier"
      Then the page says "None of its last deploys was timed."
      And the page does not say "Timed:"

    Scenario: No line where nobody has said how soon it is expected back
      Given notifier's deploys took "2" and its goings back "" minutes
      And nobody has said how soon notifier is expected back
      When they open "/health/notifier"
      Then the page says "Tier: "
      And the page does not say "for restoring it"

    Scenario Outline: The engine answers <status>: the rest stands, and no time is made up
      Given the engine refuses the times with <status>
      When they open "/health?tab=slas"
      Then the page says "<said>"
      And the page says "Expected back within 20 min."
      And the page does not say "not measured"

      Examples:
        | status | said                                                                     |
        | 403    | Your role doesn't show how long deploys take.                            |
        | 503    | The engine doesn't answer now, so how long deploys take isn't known.     |

  Rule: What it runs, by the deploys recorded on GitHub

    Scenario Outline: A service that is <how>
      Given notifier is "<how>"
      When they open "/health/notifier"
      Then the page says "What it runs"
      And the page says "<said>"
      And the page says "<also>"
      And the page does not say "<never>"

      Examples:
        | how                              | said                                       | also                                             | never                     |
        | well deployed                    | eeeeeee                                    | Sell more                                        | known to work             |
        | being deployed                   | Being deployed since                       | The last version known to work                   | what runs is not known    |
        | badly deployed                   | did not end well, so what runs is not known | The last version known to work                  | is held                   |
        | badly deployed, with none before | did not end well, so what runs is not known | There is no earlier version to go back to.            | is held                   |
        | held at an earlier version       | It is held at an earlier version, ddddddd  | Main has more than this version: 14 merges.      | what runs is not known    |
        | held, level with main            | It is held at an earlier version, ddddddd  | until someone deploys main again.                | Main has more             |
        | held at the image before a patch | It is held at an earlier version, eeeeeee (image 1a2b3c4) | Sell more (image 1a2b3c4)         | Main has more             |
        | never deployed                   | No deploy of it is recorded yet.           | See its deploys on GitHub                        | what runs is not known    |

    Scenario: Going back is seen as its run ends
      Given notifier is "well deployed"
      And a job takes notifier back
      When they open "/health/notifier"
      Then the page says "Sell more"
      When that job ends
      Then the page says "It is held at an earlier version, ddddddd"

    Scenario Outline: Nothing is said of a service <which>
      Given <given>
      When they open "/health/notifier"
      Then the page says "Its SLA"
      And the page does not say "What it runs"

      Examples:
        | which                         | given                                                 |
        | whose deploys can't go back   | notifier's deploys can't go back                      |
        | that the engine never saw     | the engine refuses what it knows of notifier with 404 |

    Scenario Outline: What runs isn't guessed when the engine answers <status>
      Given the engine refuses what it knows of notifier with <status>
      When they open "/health/notifier"
      Then the page says "<said>"

      Examples:
        | status | said                                                              |
        | 403    | Your role doesn't show this now. So what it runs isn't known.     |
        | 503    | The engine doesn't answer now. So what it runs isn't known.       |

  Rule: Its data: whether the backup can be restored

    Scenario Outline: What is said of a backup that <state>
      Given notifier's backup "<state>"
      When they open "/health/notifier"
      Then the page says "Its data"
      And the page says "<said>"
      And the page says "<also>"
      And the page says "<often>"

      Examples:
        | state                                  | said                              | also                              | often                                      |
        | passed                                 | The backup was restored and checked on | in 3 min, with everything until | It is tried by itself every 30 days. |
        | passed, with nothing written after it  | The backup was restored and checked on | nothing was written after that  | It is tried by itself every 30 days. |
        | failed after one that passed           | The last try failed on            | a segment is missing              | The last time it passed, it was restored   |
        | failed the first time                  | The last try failed on            | None has passed yet.              | The next try is due.                       |
        | could not start                        | The last try could not run on     | that unit is frozen               | The last time it passed, it was restored   |
        | is being tried                         | It is being tried since           | with everything until             | It is tried by itself every 30 days.       |
        | was never tried                        | Never tried from here.            | It is tried by itself every day.  | The next try is due.                       |
        | is not declared                        | Never tried from here.            | This service's backup isn't tried by itself. | Its SLA                         |

    Scenario: What the engine doesn't know of a try is left out
      Given notifier's backup "passed, and little is known of it"
      When they open "/health/notifier"
      Then the page says "The backup was restored and checked on"
      And the page does not say "with everything until"
      And the page does not say "nothing was written"

    Scenario: It is tried now, from its own form
      Given notifier's backup "failed after one that passed"
      When they open "/health/notifier"
      And they press "Try the backup now"
      Then the address is "/health/notifier?job=backup.drill"
      And the form asks "Units" with "app"
      And the page says "See the last try"

    Scenario: A try that ends is read at once
      Given notifier's backup "is being tried"
      And the run that tries notifier's backup
      When they open "/health/notifier"
      Then the page says "It is being tried since"
      When the try of notifier's backup fails
      Then the page says "The last try failed on"
      And the page does not say "It is being tried since"

    Scenario: Two units with a database, each by its name
      Given two units of notifier have a database
      When they open "/health/notifier"
      Then the page says "worker"
      And the page says "Never tried from here."
      And the page says "See the last try of app"

    Scenario Outline: Never called untried when that is not known: <status>
      Given the engine refuses what it knows of notifier with <status>
      When they open "/health/notifier"
      Then the page says "<said>"
      And the page does not say "Never tried"

      Examples:
        | status | said                                                                               |
        | 403    | You can't see this service's backups with your role.                               |
        | 503    | The engine doesn't answer, so when the backup was last tried isn't known.          |

    Scenario Outline: No card for a service <which>
      Given <given>
      When they open "/health/notifier"
      Then the page says "Its SLA"
      And the page does not say "by itself"
      And the page does not say "backup was last tried"

      Examples:
        | which                       | given                                                      |
        | without a database          | the engine can check and heal notifier                     |
        | that the engine never saw   | the engine refuses what it knows of notifier with 404      |

    Scenario Outline: What was said last stands when the engine answers <status>
      Given notifier's backup "is being tried"
      And the run that tries notifier's backup
      When they open "/health/notifier"
      Then the page says "It is being tried since"
      When the engine answers <status> of notifier as the try ends
      Then the page says "<said>"
      And the page says "It is being tried since"

      Examples:
        | status | said                                                              |
        | 503    | The engine doesn't answer now. This is what the engine said last. |
        | 403    | Your role doesn't show this now. This is what the engine said last. |
