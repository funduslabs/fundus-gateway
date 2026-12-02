-- SpiceDB's own PostgreSQL (BENCH_SPICEDB_HOST=spicedb-postgres): statement
-- counts like the shared cluster.
create extension if not exists pg_stat_statements;
