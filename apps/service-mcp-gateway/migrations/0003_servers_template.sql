ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "template_id" text;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD COLUMN "template_version" integer;--> statement-breakpoint
ALTER TABLE "mcp_gateway"."servers_server" ADD CONSTRAINT "servers_server_template" CHECK ((template_id is null) = (template_version is null));