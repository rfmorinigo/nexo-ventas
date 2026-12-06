import { driver, type QueryPort } from "./postgres";
import { assert } from "../shared/errors";
export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();
class Statement {
  private values: unknown[] = [];
  private conflict?: string;
  constructor(private sql: string) {}
  bind(...values: unknown[]) {
    this.values = values;
    return this;
  }
  expectChange(message: string) {
    this.conflict = message;
    return this;
  }
  async execute(port: QueryPort) {
    let index = 0;
    const sql = this.sql.replace(/\?/g, () => "$" + ++index);
    if (index !== this.values.length)
      throw new Error("Cantidad de parámetros SQL inválida.");
    const { rows: results } = await port.query(sql, this.values);
    if (this.conflict) assert(results.length > 0, this.conflict, 409);
    return { results };
  }
  async run() {
    return (await driver()).transaction((tx) => this.execute(tx));
  }
  async first<T = Record<string, unknown>>() {
    return (await this.run()).results[0] as T | undefined;
  }
}
const adapter = {
  prepare(sql: string) {
    return new Statement(sql);
  },
  async batch(statements: Statement[]) {
    return (await driver()).transaction(async (tx) => {
      const output = [];
      for (const statement of statements)
        output.push(await statement.execute(tx));
      return output;
    });
  },
};
export const database = () => adapter;
export function camelRow<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_, c) => c.toUpperCase()),
      value,
    ]),
  ) as T;
}
export async function rows<T>(sql: string, ...params: unknown[]) {
  return (
    await adapter
      .prepare(sql)
      .bind(...params)
      .run()
  ).results.map((r) => camelRow<T>(r));
}
