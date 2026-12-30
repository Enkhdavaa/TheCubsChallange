// The parts of Cloudflare's API the leaderboard uses

export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface Database {
  prepare(sql: string): Statement;
}

export interface Env {
  DB: Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
  WRITE_LIMIT: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
}
