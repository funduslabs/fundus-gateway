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
      | {"addressRefresh": "30d"}                                    | addressRefresh    |
      | {"nat64Prefixes": ["64:ff9b::/64"]}                          | nat64Prefixes     |
      | {"nat64Prefixes": [":::/96"]}                                | nat64Prefixes     |
