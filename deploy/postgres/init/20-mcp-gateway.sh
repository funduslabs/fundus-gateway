#!/bin/sh
# Runs once, when the PostgreSQL volume is empty, after 10-platform.sh.
# Creates the gateway's two roles in the database `fundus` (ADR G-0011
# §2.5, §7.4.3, ADR 0006):
#
# - `mcp_gateway_owner`, the migration role: may create schemas; the gateway
#   creates its schema `mcp_gateway`, runs its migrations and grants the
#   application role its rights at start;
# - `mcp_gateway_app`, the application role: plain login role, no
#   BYPASSRLS, owns no table, so row-level security holds for it.
#
# Neither may connect to another database (10-platform.sh revokes CONNECT
# from PUBLIC).
#
# The erasure journal of the gateway's pseudonymisation (ADR 0022 §3) gets a
# database of its own, `mcp_gateway_journal`, so it can be kept out of the
# backups of `fundus`, with the same two kinds of role:
# `mcp_gateway_journal_owner` (creates the schema `mcp_gateway_journal` at
# start) and `mcp_gateway_journal_app`.
set -eu

psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set owner_password="$MCP_GATEWAY_DATABASE_OWNER_PASSWORD" \
  --set app_password="$MCP_GATEWAY_DATABASE_APP_PASSWORD" \
  --set journal_owner_password="$MCP_GATEWAY_JOURNAL_OWNER_PASSWORD" \
  --set journal_app_password="$MCP_GATEWAY_JOURNAL_APP_PASSWORD" <<'SQL'
create role mcp_gateway_owner login nosuperuser nocreatedb nocreaterole nobypassrls password :'owner_password';
create role mcp_gateway_app login nosuperuser nocreatedb nocreaterole nobypassrls password :'app_password';
grant connect on database fundus to mcp_gateway_owner, mcp_gateway_app;
grant create on database fundus to mcp_gateway_owner;

create role mcp_gateway_journal_owner login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_owner_password';
create role mcp_gateway_journal_app login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_app_password';
create database mcp_gateway_journal;
revoke connect, temporary on database mcp_gateway_journal from public;
grant connect on database mcp_gateway_journal to mcp_gateway_journal_owner, mcp_gateway_journal_app;
grant create on database mcp_gateway_journal to mcp_gateway_journal_owner;
\connect mcp_gateway_journal
revoke create on schema public from public;
SQL
