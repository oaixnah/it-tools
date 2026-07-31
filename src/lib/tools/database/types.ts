export const databaseDialects = [
  "postgresql",
  "mysql",
  "mariadb",
  "sqlite",
  "sqlserver",
] as const;

export type DatabaseDialect = (typeof databaseDialects)[number];

export const databaseDialectLabels: Record<DatabaseDialect, string> = {
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  sqlserver: "SQL Server",
};
