Feature: The network of our code, inside the console
  What our code is made of and what uses what are at /network, drawn by pgraph from the graph files
  the engine reads from cubletgraph-data at /console/network/code. Each view has an address of its
  own, and a list beside the picture shows the same nodes.

  Background:
    Given the engine has the graph of alpha and beta

  Rule: Moving about

    Scenario: The top shows the packages
      When they open "/network"
      Then the nodes shown are "alpha, beta"
      And the page says "2 shown, 1 links"
      And the page says "Read from cubletgraph-data at abcdef1."
      And the button "Inside" is disabled
      And the button "Connections" is disabled

    Scenario: Opening a package shows what is inside it, and where it is
      When they open "/network"
      And they press "Open alpha"
      Then the address is "/network?centre=code%3Apackage%2Falpha"
      And the nodes shown are "one, two, beta"
      And the places above are "Top, alpha"
      When they press "Top"
      Then the nodes shown are "alpha, beta"

    Scenario: Its connections, from the buttons or the picture
      When they open "/network?centre=code:package/alpha"
      And they press "Connections"
      Then the address is "/network?centre=code%3Apackage%2Falpha&mode=around"
      And the nodes shown are "alpha, beta"
      When they press "Inside"
      Then the nodes shown are "one, two, beta"
      When they double-click "one" in the picture
      Then the nodes shown are "one, beta.ids"
      And the places above are "Top, alpha, one"
      When they press "alpha"
      Then the nodes shown are "one, two, beta"

    Scenario: Back goes to the view before
      When they open "/network"
      And they press "Open alpha"
      And they go back
      Then the nodes shown are "alpha, beta"

    Scenario: A node that holds nothing is seen with its connections
      When they open "/network?centre=code:cublet/beta.ids"
      Then the nodes shown are "one, beta.ids"
      And the button "Inside" is disabled

    Scenario: A node no longer there
      When they open "/network?centre=code:package/gone"
      Then the page says "There is no node code:package/gone in the network now."
      And the nodes shown are "alpha, beta"

  Rule: One node

    Scenario: Picked in the list, it is told of beside it, and the address keeps it
      When they open "/network"
      And they press "alpha"
      Then the address is "/network?selected=code%3Apackage%2Falpha"
      And the side says "Uses (1)"
      And the side says "Cublets"
      And the picture marks "alpha"

    Scenario: Picked in the picture
      When they open "/network"
      And they click "beta" in the picture
      Then the side says "Used by (1)"
      When they click nothing in the picture
      Then the side says "Pick a node to see it here."

    Scenario: What it links to leads to that node's connections
      When they open "/network?selected=code:package/alpha"
      And they press "beta" in the side
      Then the address is "/network?centre=code%3Apackage%2Fbeta&mode=around"

  Rule: Finding and drawing

    Scenario: Found by its name
      When they open "/network"
      And they type "ids" as "Find in the network"
      And they press "beta.ids"
      Then the nodes shown are "one, beta.ids"
      When they type "nothing like it" as "Find in the network"
      Then the page says "Nothing is called that."

    Scenario: The layout is kept in the address
      When they open "/network"
      And they choose "radial" as "Layout"
      Then the address is "/network?layout=radial"
      And the picture is drawn "radial"

    Scenario: The names are drawn again in the ink of the theme chosen
      When they open "/network"
      Then the picture is drawn 1 time
      When they press the dark mode switch
      Then the picture is drawn 2 times

    Scenario: The names are drawn again when the device changes its theme
      Given their device is dark
      When they open "/network"
      Then the picture is drawn 1 time
      When their device turns light
      Then the picture is drawn 2 times

    Scenario: Without WebGL, the list still shows the network
      Given the browser can't draw the picture
      When they open "/network"
      Then the page says "The picture can't be drawn here (no WebGL)"
      And the nodes shown are "alpha, beta"

  Rule: What can't be read

    Scenario: The engine can't read the graph
      Given the engine says "Sustenaut/cubletgraph-data has no graph files yet: its nightly job has not written them"
      When they open "/network"
      Then the page says "its nightly job has not written them"

    Scenario: Graph files pgraph can't read
      Given the graph file is of format 9
      When they open "/network"
      Then the page says "The graph files can't be read"
