-- Databases and roles of the benchmark, as an operator creates them
-- (ADR G-0011 §7.4.3): an owner that migrates and a plain application role.
create role platform_owner login password 'platform_owner';
create role platform_app login password 'platform_app';
create database platform;
grant create on database platform to platform_owner;

create role gateway_owner login password 'gateway_owner';
create role gateway_app login password 'gateway_app';
create database gateway owner gateway_owner;

create role spicedb login password 'spicedb';
create database spicedb owner spicedb;

\connect platform
create extension if not exists pg_stat_statements;
