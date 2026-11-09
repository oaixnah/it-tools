export interface MigrationFile {
  fileName: string;
  sql: string;
}

export interface ParsedMigrationFileName {
  version: number;
  name: string;
}

export interface MigrationLedgerEntry {
  version: number;
  name: string;
  fileName: string;
  sha256: string;
  bytes: number;
  sql: string;
}

export interface MigrationInspection {
  ok: boolean;
  problems: string[];
  migrations: MigrationLedgerEntry[];
}

export interface AppliedMigration {
  version: number;
  name: string;
  checksum: string;
}

export interface MigrationRunPlan {
  ok: boolean;
  problems: string[];
  pending: MigrationLedgerEntry[];
}

export interface MigrationLedgerReport {
  schemaVersion: 1;
  ok: true;
  count: number;
  migrations: Array<{
    version: number;
    name: string;
    fileName: string;
    sha256: string;
    bytes: number;
  }>;
}

export interface MigrationBaselineEntry {
  version: number;
  name: string;
  checksum: string;
}

export interface MigrationQueryClient {
  query(text: string, values?: unknown[]): Promise<unknown>;
}

export const schemaMigrationTableSql: string;
export const migrationLedgerInsertSql: string;

export function checksumSql(source: string): string;

export function parseMigrationFileName(
  fileName: string,
): ParsedMigrationFileName | null;

export function stripTransactionWrapper(source: string): string;

export function inspectMigrations(files: MigrationFile[]): MigrationInspection;

export function planMigrationRun(
  migrations: MigrationLedgerEntry[],
  applied: AppliedMigration[],
): MigrationRunPlan;

export function createMigrationLedgerReport(
  migrations: MigrationLedgerEntry[],
): MigrationLedgerReport;

export function createBaselineEntries(
  migrations: MigrationLedgerEntry[],
  throughVersion: number,
): MigrationBaselineEntry[];

export function applyMigrationPlan(
  client: MigrationQueryClient,
  pending: MigrationLedgerEntry[],
): Promise<void>;
