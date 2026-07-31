export const databaseDialects = [
  "postgresql",
  "mysql",
  "mariadb",
  "sqlite",
  "sqlserver",
] as const;

export type DatabaseDialect = (typeof databaseDialects)[number];
