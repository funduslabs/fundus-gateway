Feature: The gateway refuses an invalid configuration
  The gateway checks products.mcp-gateway of fundus.config.yaml at start and
  stops with a message that names the problem, without repeating secrets.

  Scenario Outline: A malformed connection URL stops the start without showing its password
    When a gateway starts with the <dependency> URL "<url>"
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.<key>.url"
    And its log does not contain "not-to-be-logged"

    Examples:
      | dependency | key      | url                                                   |
      | Valkey     | valkey   | redis://gateway:not-to-be-logged@[valkey:6379         |
      | Valkey     | valkey   | redis:gateway:not-to-be-logged@valkey:6379            |
      | Valkey     | valkey   | redis:/gateway:not-to-be-logged@valkey:6379           |
      | database   | database | postgres:gateway:not-to-be-logged@database/gateway    |

  Scenario Outline: An invalid upstream setting stops the start
    When a gateway starts with the upstream settings '<settings>'
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.upstream.<key>"

    Examples:
      | settings                                                     | key               |
      | {"timeout": "2m", "maxTimeout": "1m"}                        | timeout           |
      | {"responseSizeLimit": 2048, "maxResponseSizeLimit": 1024}    | responseSizeLimit |
      | {"timeout": "0s"}                                            | timeout           |

  Scenario Outline: A way out the gateway cannot call stops the start
    When a gateway starts with the way out "<url>"
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.wayOut.url"

    Examples:
      | url                     |
      | https://gateway:3001    |
      | ftp://gateway:3001      |
      | not a url               |

  Scenario Outline: A domain of the demos that is none stops the start
    When a gateway starts with the domain "<url>" for demos
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.platform.demos.baseUrl"

    Examples:
      | url                          |
      | http://demo.example.com/path |
      | ftp://demo.example.com       |
      | demo.example.com             |
      | https://demo.example.com     |
      | http://127.0.0.1             |

  Scenario: A gateway starts with a domain of the demos, and without the setting, as before
    When a gateway starts with the domain "http://demo.example.com" for demos
    Then that gateway starts
    Given a second gateway

  Scenario: An invalid catalog template stops the start
    When a gateway starts with the template:
      """
      { "id": "broken", "version": 1, "vendor": "Stub Labs", "name": "Broken",
        "description": { "en": "Broken.", "de": "Kaputt." }, "checkedAt": "2026-12-01",
        "transport": "streamable_http",
        "url": { "pattern": "https://{site}.example.com/mcp?token=1", "variables": [] },
        "credentialMode": "oauth_per_person", "oauth": null, "suggestedPrefix": "broken",
        "recommendedPermissions": [] }
      """
    Then that gateway does not start
    And its log names the problem "url.pattern"
    And its log names the problem "oauth"

  Scenario: Two templates with the same id stop the start
    When a gateway starts with two templates of the id "stub-copy"
    Then that gateway does not start
    And its log names the problem "repeats the id stub-copy"

  Scenario: A template with a placeholder in its path stops the start
    When a gateway starts with the template:
      """
      { "id": "path-placeholder", "version": 1, "vendor": "Stub Labs", "name": "Path",
        "description": { "en": "Path.", "de": "Pfad." }, "checkedAt": "2026-12-01",
        "transport": "streamable_http",
        "url": { "pattern": "https://mcp.example.com/{tenant}/mcp",
          "variables": [ { "name": "tenant", "label": { "en": "Tenant", "de": "Mandant" }, "pattern": "[a-z]+", "example": "acme" } ] },
        "credentialMode": "none", "oauth": null, "suggestedPrefix": "path", "recommendedPermissions": [] }
      """
    Then that gateway does not start
    And its log names the problem "only in the host and port"


  Scenario Outline: A template's OAuth issuer that could leave its authority stops the start
    When a gateway starts with the template:
      """
      { "id": "issuer", "version": 1, "vendor": "Stub Labs", "name": "Issuer",
        "description": { "en": "Issuer.", "de": "Aussteller." }, "checkedAt": "2026-12-03",
        "transport": "streamable_http",
        "url": { "pattern": "https://mcp.example.com/mcp",
          "variables": [ { "name": "tenant", "label": { "en": "Tenant", "de": "Mandant" }, "pattern": "<pattern>", "example": "acme" } ] },
        "credentialMode": "oauth_per_person",
        "oauth": { "authorizationServer": { "discovery": "issuer", "issuer": "<issuer>" },
          "clientRegistration": "pre_registered", "scopes": [] },
        "suggestedPrefix": "issuer", "recommendedPermissions": [] }
      """
    Then that gateway does not start
    And its log names the problem "<problem>"

    Examples:
      | issuer                                    | pattern   | problem                                     |
      | https://login.example.com/{other}/v2.0    | [a-z]+    | Every placeholder must be declared          |
      | https://login.example.com/v2.0            | [a-z]+    | Every placeholder must be declared          |
      | ftp://login.example.com/{tenant}/v2.0     | [a-z]+    | oauth.authorizationServer.issuer            |
      | https://login.example.com/{tenant}?x=1    | [a-z]+    | oauth.authorizationServer.issuer            |
      | https://login.example.com/{tenant}/v2.0   | [a-z.]+   | Must not match . or .. when the variable    |
      | https://{tenant}.login.example.com/v2.0   | [a-z]+    | Must have in its host only placeholders     |
      | https://login.example.com/{tenant}/%2e%2e | [a-z]+    | oauth.authorizationServer.issuer            |

  Scenario: A template whose issuer is a root URL with the server's host variable starts
    When a gateway starts with the template:
      """
      { "id": "root-issuer", "version": 1, "vendor": "Stub Labs", "name": "Root issuer",
        "description": { "en": "Root issuer.", "de": "Wurzel-Aussteller." }, "checkedAt": "2026-12-03",
        "transport": "streamable_http",
        "url": { "pattern": "https://{site}.example.com/mcp",
          "variables": [ { "name": "site", "label": { "en": "Site", "de": "Website" }, "pattern": "[a-z]+", "example": "acme" } ] },
        "credentialMode": "oauth_per_person",
        "oauth": { "authorizationServer": { "discovery": "issuer", "issuer": "https://{site}.auth.example.com" },
          "clientRegistration": "pre_registered", "scopes": [] },
        "suggestedPrefix": "root", "recommendedPermissions": [] }
      """
    Then that gateway starts

  Scenario Outline: The removed setting "<setting>" stops the start with the way forward
    When a gateway starts with the removed setting "<setting>" as '<value>'
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.<setting>"
    And its log names the problem "server credentials are secrets of the platform"
    And its log does not contain "not-to-be-logged"

    Examples:
      | setting        | value                                                                               |
      | secrets        | {"static": [{"reference": "vault://secret/a#token", "value": "not-to-be-logged"}]}  |
      | secretProvider | {"address": "https://gateway:not-to-be-logged@provider.example.com"}                |

  Scenario: A configuration without key management stops the start
    When a gateway starts without key management
    Then that gateway does not start
    And its log names the problem "keyManagement"
