Feature: The console module's assets
  The image serves the build of module-mcp-gateway below /module/. The
  platform's module proxy fetches the files there, without credentials, and
  serves them to browsers below /_modules/mcp-gateway/. The build exposes
  only the module configuration, and its addresses are relative to its
  entry, so it loads from either place.

  @operation:getManifest:200
  Scenario: The module entry exposes only the module configuration, with relative addresses
    When I call GET "/module/mf-manifest.json" on the gateway
    Then the response status is 200
    And the response content type is "application/json"
    And the response has the header "etag"
    And the response value "/metaData/name" is "fundus_mcp_gateway"
    And the response value "/metaData/publicPath" is "auto"
    And the response value "/exposes/0/name" is "module"
    And I remember the response value "/metaData/remoteEntry/name" as "remoteEntry"

  @operation:getManifest:200
  Scenario: The module's code
    When I call GET "/module/mf-manifest.json" on the gateway
    And I remember the response value "/metaData/remoteEntry/name" as "remoteEntry"
    And I call GET "/module/{remoteEntry}" on the gateway
    Then the response status is 200
    And the response content type is "text/javascript"

  @operation:getManifest:200
  Scenario: A missing file is a 404
    When I call GET "/module/static/js/missing.js" on the gateway
    Then the response status is 404
    And the response content type is "application/vnd.api+json"

  @operation:getManifest:200
  Scenario: Module assets cannot be written
    When I call POST "/module/mf-manifest.json" on the gateway
    Then the response status is 404
