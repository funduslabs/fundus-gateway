Feature: The console module's assets
  The image serves the build of module-mcp-gateway below /module/<version>/,
  where <version> is the manifest's. The platform fetches the files there,
  without credentials, and serves them to browsers below
  /_modules/mcp-gateway/<version>/.

  Background:
    When I call GET "/.well-known/fundus-manifest" on the gateway
    Then I remember the response value "/version" as "version"

  @operation:getManifest:200
  Scenario: The remote entry of the manifest's version
    When I call GET "/module/{version}/mf-manifest.json" on the gateway
    Then the response status is 200
    And the response content type is "application/json"
    And the response has the header "etag"
    And the response value "/metaData/name" is "fundus_mcp_gateway"
    And the response value "/metaData/publicPath" matches "^/_modules/mcp-gateway/[0-9]+[.][0-9]+[.][0-9]+/$"
    And the response value "/exposes/0/name" is "routes"
    And I remember the response value "/metaData/remoteEntry/name" as "remoteEntry"

  @operation:getManifest:200
  Scenario: The remote's code
    When I call GET "/module/{version}/mf-manifest.json" on the gateway
    And I remember the response value "/metaData/remoteEntry/name" as "remoteEntry"
    And I call GET "/module/{version}/{remoteEntry}" on the gateway
    Then the response status is 200
    And the response content type is "text/javascript"

  @operation:getManifest:200
  Scenario: Files of another version are not served
    When I call GET "/module/0.0.0/mf-manifest.json" on the gateway
    Then the response status is 404

  @operation:getManifest:200
  Scenario: A missing file is a 404
    When I call GET "/module/{version}/static/js/missing.js" on the gateway
    Then the response status is 404
    And the response content type is "application/vnd.api+json"

  @operation:getManifest:200
  Scenario: Module assets cannot be written
    When I call POST "/module/{version}/mf-manifest.json" on the gateway
    Then the response status is 404
