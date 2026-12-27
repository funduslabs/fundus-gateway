#!/bin/sh
# Runs once, when the PostgreSQL volume is empty, after 10-platform.sh.
# Creates the gateway's two roles in the database `fundus`:
#
# - `gateway_owner`, the migration role: may create schemas; the gateway
#   creates its schema `gateway`, runs its migrations and grants the
#   application role its rights at start;
# - `gateway_app`, the application role: plain login role, no
#   BYPASSRLS, owns no table, so row-level security holds for it.
#
# Neither may connect to another database (10-platform.sh revokes CONNECT
# from PUBLIC).
#
# The erasure journal of the gateway's pseudonymisation gets a
# database of its own, `gateway_journal`, so it can be kept out of the
# backups of `fundus`, with the same two kinds of role:
# `gateway_journal_owner` (creates the schema `gateway_journal` at
# start) and `gateway_journal_app`.
set -eu

psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set owner_password="$GATEWAY_DATABASE_OWNER_PASSWORD" \
  --set app_password="$GATEWAY_DATABASE_APP_PASSWORD" \
  --set journal_owner_password="$GATEWAY_JOURNAL_OWNER_PASSWORD" \
  --set journal_app_password="$GATEWAY_JOURNAL_APP_PASSWORD" <<'SQL'
create role gateway_owner login nosuperuser nocreatedb nocreaterole nobypassrls password :'owner_password';
create role gateway_app login nosuperuser nocreatedb nocreaterole nobypassrls password :'app_password';
grant connect on database fundus to gateway_owner, gateway_app;
grant create on database fundus to gateway_owner;

create role gateway_journal_owner login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_owner_password';
create role gateway_journal_app login nosuperuser nocreatedb nocreaterole nobypassrls password :'journal_app_password';
create database gateway_journal;
revoke connect, temporary on database gateway_journal from public;
grant connect on database gateway_journal to gateway_journal_owner, gateway_journal_app;
grant create on database gateway_journal to gateway_journal_owner;
\connect gateway_journal
revoke create on schema public from public;
SQL
