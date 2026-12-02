Feature: The gateway refuses an invalid configuration
  The gateway checks products.mcp-gateway of fundus.config.yaml at start and
  stops with a message that lists every problem, without repeating secrets.

  Scenario: A malformed connection URL stops the start without showing its password
    When a gateway starts with the Valkey URL "redis://gateway:not-to-be-logged@[valkey:6379"
    Then that gateway does not start
    And its log names the problem "products.mcp-gateway.valkey.url"
    And its log does not contain "not-to-be-logged"
