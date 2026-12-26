Feature: Services and Approvals, inside the console
  What each service needs is at /services, as the engine gives it at /console/services. A check and a
  heal are jobs as any other: a unit's own say what they start. What waits for a yes or no is at
  /approvals: the same runs as in Jobs, with what is decided on.

  Background:
    Given the engine looked at the services auth, notifier and data

  Rule: Finding a service

    Scenario: Those that want something come first, each with its needs counted
      When they open "/services"
      Then the services shown are "Sustenaut/notifier, Sustenaut/auth, Sustenaut/data"
      And the service "Sustenaut/notifier" says "1 missing"
      And the service "Sustenaut/notifier" says "2 ready"
      And the service "Sustenaut/auth" says "team-access"
      And the service "Sustenaut/data" says "Not looked at yet"

    Scenario: Found by name
      When they open "/services"
      And they type "AUTH" as "Find a service"
      Then the services shown are "Sustenaut/auth"
      When they type "nothing like it" as "Find a service"
      Then the page says "No service like that."

    Scenario: Only those that want something
      When they open "/services?show=wanting"
      Then the services shown are "Sustenaut/notifier"
      When they choose "All" as "Show"
      Then the services shown are "Sustenaut/notifier, Sustenaut/auth, Sustenaut/data"

    Scenario: No service wants anything
      Given every need is ready
      When they open "/services?show=wanting"
      Then the page says "No service wants anything."

    Scenario: The engine has listed no service
      Given the engine has listed no service, saying "no round: no GitHub token"
      When they open "/services"
      Then the page says "The engine has listed no service yet."
      And the page says "no round: no GitHub token"

    Scenario: A look that failed is said, in the list and on the page
      Given the latest look at notifier failed: "pubdeploy ended with 2"
      When they open "/services"
      Then the service "Sustenaut/notifier" says "The latest look failed: pubdeploy ended with 2"
      When they follow "Sustenaut/notifier"
      Then the page says "failed: pubdeploy ended with 2"

  Rule: One service

    Scenario: What is not ready comes first, with what makes it ready
      When they open "/services"
      And they follow "Sustenaut/notifier"
      Then the address is "/services/Sustenaut/notifier"
      And the breadcrumbs are "Home, Services, notifier"
      And the needs that are not ready are "missing k8s.secret:mail, not known admin:tunnel"
      And the page says "A heal makes this."
      And the page says "Look from a laptop"
      And the page says "2 ready"

    Scenario: A service of two units shows each
      When they open "/services/Sustenaut/auth"
      Then the page says "What auth needs"
      And the page says "What team-access needs"
      And the page says "It declares no needs."
      And the page says "Every need is ready."

    Scenario: One that was not looked at yet
      When they open "/services/Sustenaut/data"
      Then the page says "It was not looked at yet."
      And the page says "None yet."

    Scenario: The earlier looks are read when asked for, and each has a page
      When they open "/services/Sustenaut/notifier"
      And they press "Show the earlier looks"
      And they follow the first earlier look
      Then the address is "/services/Sustenaut/notifier/walks/abc1"
      And the breadcrumbs are "Home, Services, notifier, An earlier look"
      And the needs that are not ready are "drifted k8s.secret:mail"

    Scenario: No earlier look, or none that can be read
      When they open "/services/Sustenaut/auth"
      And they press the last "Show the earlier looks"
      Then the page says "No look is kept yet."
      When the engine refuses with "The earlier walks could not be read"
      And they press "Show the earlier looks"
      Then the page says "The earlier walks could not be read"

  Rule: Checking and healing

    Scenario: A check starts at once, and what it found is healed from its page
      When they open "/services/Sustenaut/notifier"
      And they press "Check its needs now"
      Then the engine was asked 'POST /console/jobs/needs.check/start {"values":{"unit":"Sustenaut/notifier notifier"}}'
      And the address is "/jobs/runs/check:1"
      And the page says "0 of 2 needs looked at"
      When the check has ended
      Then the page says "1 of 2 needs are not ready"
      When they press "Heal what it found"
      Then the engine was asked "POST /console/jobs/runs/check:1/heal {}"
      And the address is "/jobs/runs/heal:1"
      And the page says "What it makes or mends"

    Scenario: A heal shows its plan, and goes on once it is approved
      When they open "/services/Sustenaut/notifier"
      And they press "Heal what is missing"
      Then the address is "/jobs/runs/heal:1"
      And the plan makes "missing k8s.secret:mail"
      And the plan leaves "not known admin:tunnel"
      When they press "Approve"
      Then the engine was asked 'POST /console/jobs/runs/heal:1/approve {"plan":"key1"}'
      And the step "k8s.secret:mail" is "running"
      And the page says "Approved by dana@example.org"
      And the page does not say "What it makes or mends"

    Scenario: Stopping asks first; what must finish is broken off by its name
      Given a heal of notifier is going
      When they open "/jobs/runs/heal:1"
      And they press "Stop"
      Then the page says "What has not started never starts."
      When they press "Cancel"
      Then the engine was asked to change nothing
      When they press "Stop"
      And they confirm with "Stop it"
      Then the engine was asked "POST /console/jobs/runs/heal:1/stop {}"
      And the dialog is gone
      And the button "Break it off" can't be pressed
      When they type "k8s.secret:mail" as "Type k8s.secret:mail to go on"
      And they press "Break it off"
      Then the engine was asked 'POST /console/jobs/runs/heal:1/break-off {"need":"k8s.secret:mail"}'

    Scenario: What goes on about the service is on its page, with what ended
      Given a heal of notifier waits, and a check of it has ended
      When they open "/services/Sustenaut/notifier"
      Then the plan makes "missing k8s.secret:mail"
      And the runs that ended are "Check notifier: Every need is ready"
      When they press "Decline"
      Then the runs that ended are "Heal notifier: Declined, Check notifier: Every need is ready"

    Scenario: One that can't be started waits and says why; a refusal is said
      Given healing notifier is blocked: "Every need was ready at the last look"
      When they open "/services/Sustenaut/notifier"
      Then the button "Heal what is missing" waits, saying "Every need was ready at the last look"
      When the engine refuses with "A check of notifier is going."
      And they press "Check its needs now"
      Then the page says "A check of notifier is going."

    Scenario: From the list of all jobs, a check asks only which one
      When they open "/jobs?tab=start&job=needs.check"
      And they press "Check it"
      Then the address is "/jobs/runs/check:1"

  Rule: Approving

    Scenario: What waits shows what is decided on, and what was decided stays below
      Given a heal of notifier waits, and a check of it has ended
      When they open "/approvals"
      Then the plan makes "missing k8s.secret:mail"
      When they press "Decline"
      Then the engine was asked 'POST /console/jobs/runs/heal:1/decline {"plan":"key1"}'
      And the page says "Nothing waits for a yes or no."
      And what was decided is "Heal notifier: Declined"

    Scenario: A text for a group, with its links
      Given a gate of docs waits for "docs-reviewers": "Sign https://docs.example.org/terms, please."
      When they open "/approvals"
      Then the page says "For the group"
      And the link "https://docs.example.org/terms" goes to "https://docs.example.org/terms" in a new tab

    Scenario: A plan that changed meanwhile is not approved
      Given a heal of notifier waits, and a check of it has ended
      When they open "/approvals"
      And the engine refuses with "The plan is not the one you were shown. Look at it again."
      And they press "Approve"
      Then the page says "The plan is not the one you were shown."

    Scenario: Nothing waits, and the engine's own approvals are nobody's decision
      Given the engine approved a check of its own
      When they open "/approvals"
      Then the page says "Nothing waits for a yes or no."
      And the page says "None yet."

    Scenario: The landing page leads to what waits
      Given a heal of notifier waits, and a check of it has ended
      When they open "/"
      And they follow "Decide"
      Then the address is "/jobs/runs/heal:1"
