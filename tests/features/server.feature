Feature: The console's server
  It serves the built page and says who the sign-in proxy signed in. It keeps nothing and holds
  no secret.

  Scenario: Who is signed in comes from the proxy's headers
    When a request for "/api/me" comes with
      | x-forwarded-email  | dana@example.org |
      | x-forwarded-groups | release          |
      | x-forwarded-groups | convergence,data |
    Then the answer is 200
    And it says the person is "dana@example.org" with "convergence, data, release"

  Scenario: Without the proxy's word nobody is signed in
    When a request for "/api/me" comes
    Then the answer is 401

  Scenario: Every page forbids scripts and styles that are not its own
    When a request for "/maintenance" comes
    Then the answer is 200
    And its "content-type" holds "text/html"
    And its "content-security-policy" holds "default-src 'none'; script-src 'self'; style-src 'self'"
    And its "cache-control" holds "no-store"

  Scenario: A file is sent again only once it changed
    When a request for "/assets/fonts/a.woff2" comes
    Then the answer is 200
    And its "content-type" holds "font/woff2"
    When the same request comes again with the answer's etag
    Then the answer is 304

  Scenario Outline: What is not there, or not allowed
    When a <method> request for "<path>" comes
    Then the answer is <status>

    Examples:
      | method | path                      | status |
      | GET    | /healthz                  | 200    |
      | HEAD   | /                         | 200    |
      | GET    | /assets/none.js           | 404    |
      | GET    | /assets/..%2Fsecret       | 404    |
      | GET    | /assets/notes.txt         | 404    |
      | GET    | /api/none                 | 404    |
      | POST   | /api/me                   | 405    |

  Scenario Outline: A server with bad settings does not start
    When the server starts with CONSOLE_SITES set to '<sites>'
    Then it stops, saying "<why>"

    Examples:
      | sites                                | why                             |
      |                                      | CONSOLE_SITES is not set        |
      | engine                               | CONSOLE_SITES is not JSON       |
      | ["https://a.example.org"]            | must be an object of addresses  |
      | {"engine": "javascript:alert(1)"}    | engine must be an https address |
      | {"engine": 1}                        | engine must be an https address |

  Scenario Outline: A person's token goes to no address that is not a site's
    When the server starts with the site "engine" and CONSOLE_SERVICES set to '<services>'
    Then it stops, saying "<why>"

    Examples:
      | services                      | why                              |
      | engine                        | CONSOLE_SERVICES is not JSON     |
      | {"engine": true}              | must be a list of names          |
      | ["https://other.example.org"] | is not in CONSOLE_SITES          |

  Scenario: The services that say what runs come from the settings
    When the server starts with the site "engine" and CONSOLE_SERVICES set to '["engine"]'
    Then it asks "https://engine.example.org" what runs

  Scenario Outline: What runs is asked with the signed-in person's token, so without one it is not
    When a request for "/api/operations" comes with
      | <header> | <value> |
    Then the answer is 401

    Examples:
      | header                   | value            |
      | x-forwarded-email        | dana@example.org |
      | x-forwarded-access-token | a.b.c            |

  Scenario: The port and the sites come from the settings
    When the server starts with CONSOLE_SITES set to '{"engine": "https://engine.example.org/x"}'
    Then it listens on 8080 and knows "engine" as "https://engine.example.org"
