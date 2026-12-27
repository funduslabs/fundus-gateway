-- FUN-304: @fundusstack/server-sdk/approvals 0.5 and later read a decision's isByRequester, which older versions stored as
-- byRequester. The decisions stored so far get the new key, in their order. approvals_request forces row-level
-- security on its owner too, so the update lifts that for its statement and forces it again.
ALTER TABLE "mcp_gateway"."approvals_request" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "mcp_gateway"."approvals_request" SET "decisions" = (
  SELECT jsonb_agg(
    CASE WHEN e.decision ? 'byRequester'
      THEN (e.decision - 'byRequester') || jsonb_build_object('isByRequester', e.decision -> 'byRequester')
      ELSE e.decision
    END ORDER BY e.position)
  FROM jsonb_array_elements("decisions") WITH ORDINALITY AS e(decision, position)
)
WHERE jsonb_path_exists("decisions", '$[*] ? (exists(@.byRequester))');--> statement-breakpoint
ALTER TABLE "mcp_gateway"."approvals_request" FORCE ROW LEVEL SECURITY;
