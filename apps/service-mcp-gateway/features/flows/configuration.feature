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
