import type { SQL } from "bun";

export type TableCounts = Record<string, number>;

export function pgEnv(url: string): Record<string, string> {
  const { hostname, port, username, password, pathname, searchParams } = new URL(url);
  const sslmode = searchParams.get("sslmode");
  return {
    PGHOST: hostname.replace(/^\[|\]$/g, ""),
    PGPORT: port || "5432",
    PGUSER: decodeURIComponent(username),
    PGPASSWORD: decodeURIComponent(password),
    PGDATABASE: decodeURIComponent(pathname.slice(1)),
    ...(sslmode ? { PGSSLMODE: sslmode } : {}),
  };
}

export async function runPg(command: string[], url: string): Promise<void> {
  const child = Bun.spawn(command, { env: { PATH: process.env.PATH ?? "", ...pgEnv(url) }, stdout: "ignore", stderr: "pipe" });
  const [code, errors] = await Promise.all([child.exited, new Response(child.stderr).text()]);
  if (code !== 0) throw new Error(`${command[0]} failed with code ${code}: ${errors.trim().slice(0, 2_000)}`);
}

export async function countTables(sql: Pick<SQL, "unsafe">): Promise<TableCounts> {
  const tables: { name: string }[] = await sql.unsafe(
    "select format('%I.%I', schemaname, tablename) as name from pg_tables where schemaname in ('public', 'drizzle') order by 1",
  );
  const counts: TableCounts = {};
  for (const { name } of tables) {
    const [row] = await sql.unsafe(`select count(*)::int as total from ${name}`);
    counts[name] = row.total;
  }
  return counts;
}
