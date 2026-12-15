// Banco em memória que imita o construtor de consultas do supabase-js (subconjunto usado
// pelas ações educacionais). Não reproduz RLS: os testes de RLS ficam em supabase/tests.
type Row = Record<string, unknown>;

export function createFakeDb(seed: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = Object.fromEntries(Object.entries(seed).map(([key, rows]) => [key, rows.map((row) => ({ ...row }))]));
  const log: Array<{ table: string; op: string; payload?: unknown }> = [];
  let counter = 0;

  function from(table: string) {
    tables[table] ??= [];
    const filters: Array<(row: Row) => boolean> = [];
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    let countMode = false;
    let headOnly = false;
    let orderBy: { column: string; ascending: boolean } | null = null;
    let limitTo: number | null = null;
    let returning = false;

    const rows = () => {
      let list = tables[table].filter((row) => filters.every((filter) => filter(row)));
      if (orderBy) {
        const { column, ascending } = orderBy;
        list = [...list].sort((a, b) => (String(a[column]) > String(b[column]) ? 1 : -1) * (ascending ? 1 : -1));
      }
      return limitTo === null ? list : list.slice(0, limitTo);
    };

    function execute() {
      if (op === "insert") {
        const items = (Array.isArray(payload) ? payload : [payload]) as Row[];
        const created = items.map((item) => ({ id: `id-${++counter}`, ...item }));
        tables[table].push(...created);
        log.push({ table, op, payload });
        return { data: returning ? created : null, error: null, count: null };
      }
      if (op === "update") {
        const matched = rows();
        matched.forEach((row) => Object.assign(row, payload));
        log.push({ table, op, payload });
        return { data: returning ? matched : null, error: null, count: null };
      }
      if (op === "delete") {
        const matched = new Set(rows());
        tables[table] = tables[table].filter((row) => !matched.has(row));
        log.push({ table, op });
        return { data: null, error: null, count: null };
      }
      const list = rows();
      return { data: headOnly ? null : list, error: null, count: countMode ? list.length : null };
    }

    const builder = {
      select(_columns?: string, options?: { count?: string; head?: boolean }) {
        if (op !== "select") returning = true;
        countMode = Boolean(options?.count);
        headOnly = Boolean(options?.head);
        return builder;
      },
      insert(value: Row | Row[]) { op = "insert"; payload = value; return builder; },
      update(value: Row) { op = "update"; payload = value; return builder; },
      delete() { op = "delete"; return builder; },
      eq(column: string, value: unknown) { filters.push((row) => row[column] === value); return builder; },
      neq(column: string, value: unknown) { filters.push((row) => row[column] !== value); return builder; },
      in(column: string, values: unknown[]) { filters.push((row) => values.includes(row[column])); return builder; },
      is(column: string, value: unknown) { filters.push((row) => (row[column] ?? null) === value); return builder; },
      not(column: string, _op: string, value: unknown) { filters.push((row) => (row[column] ?? null) !== value); return builder; },
      order(column: string, options?: { ascending?: boolean }) { orderBy = { column, ascending: options?.ascending ?? true }; return builder; },
      limit(value: number) { limitTo = value; return builder; },
      maybeSingle() {
        const result = execute();
        const list = (result.data as Row[] | null) ?? [];
        return Promise.resolve({ data: list[0] ?? null, error: null });
      },
      single() {
        const result = execute();
        const list = (result.data as Row[] | null) ?? [];
        return Promise.resolve(list[0] ? { data: list[0], error: null } : { data: null, error: { message: "not found" } });
      },
      then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) {
        return Promise.resolve(execute()).then(resolve, reject);
      }
    };
    return builder;
  }

  return { tables, log, client: { from } };
}
