Feature: The frame, which another app can stand on
  What keeps a person safe is the frame's: an app says who asks and what it answers, and can't leave
  a check out. "The desk" here is an app with a cookie of its own for the sign-in, as no proxy
  stands in front of it.

  Scenario: The browser is told who is signed in, and nothing else of them
    When someone with the cookie asks the desk GET "/api/me"
    Then the answer is 200
    And it is '{"name":"dana","permissions":["owner"],"sites":{"notes":"https://notes.example.org"}}'

  Scenario: An app that takes no proxy's word is not fooled by its headers
    When someone with the header "x-forwarded-email" asks the desk GET "/api/me"
    Then the answer is 401
    When someone with the header "x-forwarded-email" asks the desk GET "/api/spaces"
    Then the answer is 401
    And the desk's handler was given nothing

  Scenario: A handler is given the person, with what the browser is not told
    When someone with the cookie asks the desk GET "/api/spaces/one?all=1"
    Then the answer is 200
    And the desk's handler was given "/one?all=1" with the token

  Scenario: No answer of the frame's holds the token
    When someone with the cookie asks the desk for everything it answers itself
    Then none of the answers holds the token

  Scenario Outline: A change reaches a handler only from the app's own page, as JSON of 16 KB at most
    When someone with the cookie sends <bytes> bytes to "<path>" with <method>, from "<origin>" as "<type>"
    Then the answer is <status>
    And the desk's handler was given <given>

    Examples:
      | method | path        | origin                   | type                            | bytes | status | given      |
      | POST   | /api/spaces | https://desk.example.org | application/json                | 16384 | 200    | the change |
      | POST   | /api/spaces | https://desk.example.org | application/json; charset=utf-8 | 2     | 200    | the change |
      | POST   | /api/spaces | https://desk.example.org | application/json                | 16385 | 413    | nothing    |
      | POST   | /api/spaces | https://else.example.org | application/json                | 2     | 403    | nothing    |
      | POST   | /api/spaces | null                     | application/json                | 2     | 403    | nothing    |
      | POST   | /api/spaces | https://desk.example.org | text/plain                      | 2     | 415    | nothing    |
      | POST   | /api/spaces | https://desk.example.org | application/jsonp               | 2     | 415    | nothing    |
      | PUT    | /api/spaces | https://desk.example.org | application/json                | 2     | 405    | nothing    |
      | POST   | /api/read   | https://desk.example.org | application/json                | 2     | 405    | nothing    |
      | POST   | /auth/login | https://desk.example.org | application/json                | 2     | 405    | nothing    |

  Scenario: What only changes something can't be read
    When someone with the cookie asks the desk GET "/api/write"
    Then the answer is 405

  Scenario: An address of the app's own is answered before any page, and only leads on
    When a stranger asks the desk GET "/auth/login?to=/spaces"
    Then the answer is 303
    And it leads to "https://sign-in.example.org/?to=/spaces"
    And its "set-cookie" holds "state=s1"
    And its "content-security-policy" holds "default-src 'none'"

  Scenario Outline: A handler that fails says nothing of why
    When someone with the cookie asks the desk GET "<path>"
    Then the answer is 500
    And it is '{"refused":"Something went wrong here, so this was not answered"}'
    And its "content-security-policy" holds "default-src 'none'"

    Examples:
      | path           |
      | /api/fails     |
      | /auth/callback |

  Scenario Outline: An app that takes a name that is not free does not start
    When the desk starts with the area "<area>", the address "<own>" and the handler "<handler>"
    Then it stops, saying "<why>"

    Examples:
      | area   | own         | handler | why                                          |
      | auth   | /auth/login | spaces  | the server answers /auth/login itself        |
      | setup  | /setup      | spaces  | the server answers /setup itself             |
      | assets | /setup      | spaces  | it is its address                            |
      | spaces | /           | spaces  | The server can't answer / for the app        |
      | spaces | /api/me     | spaces  | The server can't answer /api/me for the app  |
      | spaces | /healthz    | spaces  | The server can't answer /healthz for the app |
      | spaces | /setup      | me      | /api/me is the frame's own                   |

  Scenario: An area's action is on a page of its own area
    When the desk starts with an area "spaces" whose action is at "/spacesuits"
    Then it stops, saying 'The action "spaces.see" is on no site, so it must be on a page of its own area'
