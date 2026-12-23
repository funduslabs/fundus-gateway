-- FUN-485: an approval request keeps the suspicious passages found in the tool definitions it asks to approve. Requests
-- opened before stay null; a pending one is checked when it is read or decided.
ALTER TABLE "mcp_gateway"."approvals_request" ADD COLUMN "findings" jsonb;