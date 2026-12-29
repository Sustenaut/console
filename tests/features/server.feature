Feature: The console's server
  It serves the built page and says who the sign-in proxy signed in. It keeps nothing
  but the tokens it traded, and holds one secret: its client's at the sign-in service.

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
    When a request for "/jobs" comes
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

  Scenario Outline: Who comes back from GitHub is led on, with only what the page needs
    When a request for "/releases/return<query>" comes
    Then the answer is 303
    And it leads to "<to>"
    And its "cache-control" holds "no-store"

    Examples:
      | query                                                               | to                                       |
      | ?code=c1&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth&state=s_1-a   | /releases/approval#code=c1&state=s_1-a   |
      | ?error=access_denied&error_description=Send+money&state=s1          | /releases/approval#error=access_denied   |
      |                                                                     | /releases                                |
      | ?iss=https%3A%2F%2Fgithub.com                                       | /releases                                |
      | ?code=c1                                                            | /releases/approval#error=unreadable      |
      | ?state=s1                                                           | /releases/approval#error=unreadable      |
      | ?code=c1&code=c2&state=s1                                           | /releases/approval#error=unreadable      |
      | ?code=c1%0d%0aSet-Cookie:a=b&state=s1                               | /releases/approval#error=unreadable      |
      | ?code=//example.org&state=s1                                        | /releases/approval#error=unreadable      |
      | ?error=&code=c1&state=s1                                            | /releases/approval#error=unreadable      |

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

  Scenario: What an area's page asks goes on to its own service, as the signed-in person
    Given a service that answers the signed-in person
    When the console's page asks GET "/api/access/people?name=bo"
    Then the answer is 200
    And the service was asked "GET /console/access/people?name=bo"
    When the console's page asks POST "/api/access/changes" with '{"kind":"set"}'
    Then the answer is 200
    And the service was asked 'POST /console/access/changes {"kind":"set"}'

  Scenario Outline: What does not go on to a service
    Given a service that answers the signed-in person
    When a <method> of "<path>" comes from "<origin>" as "<type>"
    Then the answer is <status>
    And the service was asked nothing

    Examples:
      | method | path                              | origin                      | type             | status |
      | GET    | /api/access/../operations         | https://console.example.org | application/json | 404    |
      | GET    | /api/access/%2e%2e/operations     | https://console.example.org | application/json | 404    |
      | GET    | /api/access/..%2Foperations       | https://console.example.org | application/json | 404    |
      | GET    | /api/access/..%5Coperations       | https://console.example.org | application/json | 404    |
      | GET    | /api/access//operations           | https://console.example.org | application/json | 404    |
      | GET    | /api/access/%zz                   | https://console.example.org | application/json | 404    |
      | GET    | /api/access.else                  | https://console.example.org | application/json | 404    |
      | GET    | /api/accesses                     | https://console.example.org | application/json | 404    |
      | GET    | /api/health                       | https://console.example.org | application/json | 404    |
      | POST   | /api/access/changes               | https://other.example.org   | application/json | 403    |
      | POST   | /api/access/changes               | null                        | application/json | 403    |
      | POST   | /api/access/changes               |                             | application/json | 403    |
      | POST   | /api/access/changes               | https://console.example.org | text/plain       | 415    |
      | DELETE | /api/access/changes               | https://console.example.org | application/json | 405    |

  Scenario: A change of more than 16 KB is not taken
    Given a service that answers the signed-in person
    When the console's page asks POST "/api/access/changes" with 16385 bytes
    Then the answer is 413
    And the service was asked nothing

  Scenario: Without the person's token nothing is asked
    Given a service that answers the signed-in person
    When a request for "/api/access" comes to it with no token
    Then the answer is 401
    And the service was asked nothing

  Scenario Outline: An answer that is not sound does not reach the page
    Given a service that answers <status> with '<body>'
    When the console's page asks GET "/api/access"
    Then the answer is <given>

    Examples:
      | status | body                 | given |
      | 409    | {"refused": "busy"}  | 409   |
      | 200    | <p>sign in</p>       | 502   |
      | 302    | {}                   | 502   |

  Scenario: A browser that goes away in the middle of asking leaves the server up
    Given a service that answers the signed-in person
    When a browser starts a change and goes away
    Then the server still answers

  Rule: A service can have a token of its own, which opens nothing else

    Background:
      Given observability takes a token for "for-observability" alone, as the settings say

    Scenario: The person's token is traded for the one it takes
      When the console's page asks for health
      Then the answers are "200"
      And the sign-in service was asked to trade the person's token for the scope "for-observability", as the client "console"
      And observability saw the traded token alone

    Scenario Outline: A traded token is used until just before it ends
      Given a traded token lasts <seconds> seconds
      When the console's page asks for health, and then again
      Then the answers are "200, 200"
      And <times> trades were made

      Examples:
        | seconds | times |
        | 300     | 1     |
        | 10      | 2     |

    Scenario: Those who ask at the same moment wait for one trade
      When the console's page asks for health twice at once
      Then the answers are "200, 200"
      And 1 trades were made

    Scenario Outline: No token, no question
      Given the sign-in service answers a trade with <status> and '<body>'
      When the console's page asks for health, and then again
      Then the answers are "<given>, <given>"
      And observability was asked nothing
      And 2 trades were made

      Examples:
        | status | body                              | given |
        | 400    | {"error": "invalid_request", "error_description": "Invalid token"} | 401 |
        | 400    | {"error": "invalid_request", "error_description": "Parameter 'scope' not supported"} | 502 |
        | 400    | {"error": "invalid_scope"}        | 502   |
        | 200    | {"access_token": "t"}             | 502   |
        | 500    | <p>out of order</p>               | 502   |

    Scenario Outline: A server that can't trade tokens safely does not start
      When the server starts with CONSOLE_TRADED set to '<traded>', signing in at "<sign in>" with the secret "<secret>"
      Then it stops, saying "<why>"

      Examples:
        | traded               | sign in                | secret | why                                       |
        | engine               | https://in.example.org | s      | CONSOLE_TRADED is not JSON                |
        | ["engine"]           | https://in.example.org | s      | must be an object of scopes               |
        | {"other": "for-it"}  | https://in.example.org | s      | other is not in CONSOLE_SITES             |
        | {"engine": "a b"}    | https://in.example.org | s      | engine must be one scope's name           |
        | {"engine": "for-it"} |                        | s      | CONSOLE_SIGN_IN must be an https address  |
        | {"engine": "for-it"} | http://in.example.org  | s      | CONSOLE_SIGN_IN must be an https address  |
        | {"engine": "for-it"} | https://in.example.org |        | needs CONSOLE_CLIENT_ID and CONSOLE_CLIENT_SECRET |

    Scenario: The settings say which service has a token of its own
      When the server starts with CONSOLE_TRADED set to '{"engine": "for-it"}', signing in at "https://in.example.org/realms/r/" with the secret "s"
      Then it trades tokens at "https://in.example.org/realms/r" for "https://engine.example.org" with the scope "for-it"
